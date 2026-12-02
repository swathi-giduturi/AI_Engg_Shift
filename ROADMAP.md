Status: APPROVED — 2026-11-26 (gap analysis applied)

# Roadmap — AI Agent Engineer, from scratch

Written: 2026-11-25 by the Curriculum Architect (second proposal). Updated 2026-11-26 to apply the approved `curriculum/GAP_ANALYSIS.md`: 8 new topics, 17 extended topics, 5 extended module labs, build-order moves and Essential external companions. See "What changed in this version".
Scope comes from `MASTER.md`. Job targets come from `curriculum/JD.md` (line IDs R1–R10, P1–P7).
The content team's build list, with the same IDs and folder names, is `curriculum/TOPICS.md`.

## How to read this

- **All hours are estimates, not measurements.** Nobody has timed these topics. They are effort hours, so they do not depend on how many hours a day you study. Correct them as real topics are completed.
- **Written from scratch.** Every topic is planned at full depth, as for a candidate who has never done it. Nothing is shortened, merged or skipped because of your background. `curriculum/COMPETENCY_MAP.md` is a reference for where to slow down. It does not shorten anything here.
- **Entry assumption.** You can write and run basic Python: variables, functions, classes, loops, importing a module. Everything after that is taught here. See open point 2.
- **IDs and folders.** A topic ID is `module.topic`, for example `2.2`. IDs are stable: other files point to them. New topics get new IDs at the end of their module (for example 5.8), so a module's rows are not always in number order. Each topic's files live in `lessons/<module folder>/<topic folder>/`. The folder slug is shown under each topic title.
- **Build order.** Rows inside each module table are in build order. Four topics are built early, before Project 1: 9.1, 9.2, 8.1 and 10.1 (see "Build order"). `curriculum/TOPICS.md` lists every row in exact build order.
- **Pre** = prerequisites: the earlier topic IDs you must finish first. No topic depends on one built after it.
- **JD** = the job description lines the topic covers. In module 1 the topics *support* those lines; they do not cover them alone.
- **Extended** in a topic cell means the gap analysis added content to that topic; the added hours are already in its row.
- **Essential companions** under each module are external courses or documents to do alongside the module. They come from `curriculum/GAP_ANALYSIS.md` section 7; the Resource Researcher verifies them per topic before use.
- A topic is complete only when you have explained it correctly and passed its exercise (`CLAUDE.md` section 5).
- No SDK names, versions or API details are fixed here. The Resource Researcher verifies those per topic.

### The practice ladder — five hour columns

| Column | What you do |
|---|---|
| **Learn** | Study the lesson and its sources. |
| **Lab** (guided lab) | Follow numbered steps, type and run each one, and compare with what you should see. |
| **Solo** (solo exercise) | Build the task from a blank file, with no steps given. |
| **Debug** (debug task) | Find and fix planted faults in code that looks correct. |
| **Doubts** (doubts and revision) | Re-read weak parts, explain the topic back, do the quiz and the interview questions, check your work against the rubric. |

Each teaching module ends with a **module lab**: one build that combines the module's topics. It has its own hours. Project modules have no module lab, because the project is the combined build.

In project modules the same five columns are used: **Solo** is building, **Debug** is fixing and hardening, **Lab** is zero.

## Summary

All figures are estimated hours. Module totals include topics built early (9.1, 9.2, 8.1, 10.1) in their own module.

| # | Module (folder) | Topics | Learn | Lab | Solo | Debug | Doubts | Module lab | Total | Running total (by module number) |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Foundations (`01-foundations`) | 9 | 10.5 | 8.5 | 11.5 | 5.5 | 4.5 | 4 | 44.5 | 44.5 |
| 2 | Claude API and the agent loop (`02-claude-api`) | 8 | 11.5 | 8.5 | 14 | 6 | 4.5 | 4.5 | 49 | 93.5 |
| 3 | Claude Code in depth (`03-claude-code`) | 5 | 8 | 5.5 | 7.5 | 3 | 2.5 | 3 | 29.5 | 123 |
| 4 | Extending Claude Code (`04-extending-claude-code`) | 5 | 7.5 | 5 | 9.5 | 3.5 | 3 | 4.5 | 33 | 156 |
| 5 | MCP (`05-mcp`) | 8 | 12.5 | 9 | 15.5 | 6 | 4.5 | 6 | 53.5 | 209.5 |
| 6 | Agent SDK and agent architecture (`06-agent-sdk`) | 8 | 13.5 | 8.5 | 18 | 6.5 | 6 | 5 | 57.5 | 267 |
| 7 | **Project 1 — Agentic QA Engineering Platform** (`07-project-1-agentic-qa-platform`) | 3 milestones | 1 | 0 | 19.5 | 4 | 2.5 | — | 27 | 294 |
| 8 | Context engineering, memory, RAG, vector databases (`08-context-memory-rag`) | 8 | 14 | 8.5 | 18 | 5.5 | 5 | 5 | 56 | 350 |
| 9 | Evaluation, trajectory analysis, observability (`09-evaluation-and-observability`) | 5 | 9 | 6 | 12 | 4.5 | 3 | 4 | 38.5 | 388.5 |
| 10 | Guardrails and security (`10-guardrails-and-security`) | 8 | 12.5 | 9 | 14 | 5.5 | 4 | 5.5 | 50.5 | 439 |
| 11 | Cost, performance and reliability (`11-cost-and-performance`) | 4 | 5 | 3.5 | 7 | 3 | 2 | 3 | 23.5 | 462.5 |
| 12 | **Project 3 — Enterprise Knowledge Agent** (`12-project-3-enterprise-knowledge-agent`) | 3 milestones | 1 | 0 | 20 | 4 | 2.5 | — | 27.5 | 490 |
| 13 | CI/CD, Docker, deployment, production monitoring (`13-cicd-and-deployment`) | 10 | 13.5 | 11 | 17.5 | 8 | 5.5 | 5.5 | 61 | 551 |
| 14 | **Project 2 — Autonomous Developer Assistant** (`14-project-2-developer-assistant`) | 3 milestones | 1 | 0 | 18 | 4 | 2.5 | — | 25.5 | 576.5 |
| 15 | Cloud platforms, compliance, enterprise leadership (`15-cloud-compliance-leadership`) | 5 | 8 | 3.5 | 9 | 2.5 | 2.5 | 3 | 28.5 | 605 |
| 16 | Interview preparation and public proof (`16-interviews-and-public-proof`) | 4 | 4.5 | 3 | 15.5 | 2 | 2.5 | 3 | 30.5 | 635.5 |
| | **Total (estimate)** | **87 topics + 9 milestones** | **133** | **89.5** | **226.5** | **73.5** | **57** | **56** | **635.5** | |

About 70% of the time is hands-on (labs, solo exercises, debug tasks and module labs: 445.5 of 635.5 hours). That is on purpose: the target is "can build alone", and only building gets you there.

**Module order.** The Claude API comes before Claude Code. Every later tool (Claude Code, the Agent SDK, MCP) runs the same loop: the model asks for a tool, your code runs it, the result goes back. Writing that loop by hand once makes the rest explainable.

**Project order.** The three projects keep their names and numbers from `MASTER.md`. They are built in dependency order: Project 1 after modules 1–6 plus four early topics; Project 3 after modules 8–11; Project 2 last, because it needs CI/CD (module 13).

### Build order

Modules are built in number order, with one exception. After module 6 and before Project 1, build these four topics, in this order:

| Order | Topic | Why early |
|---|---|---|
| 1 | 9.1 Evaluation fundamentals | Project 1's design (7.1) sets pass criteria from the start |
| 2 | 9.2 Graders and model judges | Project 1 needs a way to score its first task set |
| 3 | 8.1 Context engineering | Project 1 is multi-agent and long-running |
| 4 | 10.1 Agent threat model | 7.1 must design security, not add it later |

Their modules' other topics stay where they are. Module labs 8, 9 and 10 are still built at the end of their modules. Inside modules, the new topics sit where their prerequisites need them: 2.7 and 2.8 after 2.6; 4.5 after 4.4; 5.8 after 5.5 and before 5.6; 6.7 after 6.5 and before 6.6; 6.8 after 6.6; 10.8 after 10.3; 13.10 after 13.4.

---

## Module 1 — Foundations (44.5 h estimated)

Folder: `01-foundations`. Why first: an agent is a program that calls a language model in a loop. You need the Python features that program uses, and a working picture of what the model is doing, before any agent code makes sense. Python topics come first so that the three model topics (1.7–1.9) can be practised with real calls.

| ID | Topic (folder slug) | Outcome — can do without help | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 1.1 | Python working environment: virtual environments (a private set of packages for one project), dependencies, running scripts, a first automated test<br>`1.1-python-environment` | Set up a new Python project from an empty folder, install a dependency, and write and run one passing automated test | — | 1 | 1 | 1 | 0.5 | 0.5 | 4 | R1 |
| 1.2 | Type hints (labels saying what kind of value a variable holds) and data models (classes that check their own data)<br>`1.2-type-hints-data-models` | Write a typed data model that rejects bad input with a clear error | 1.1 | 1 | 1 | 1.5 | 0.5 | 0.5 | 4.5 | R1, R2 |
| 1.3 | JSON (a text format for structured data) and JSON schemas (a description of what a valid JSON document must contain)<br>`1.3-json-and-json-schemas` | Write a JSON schema by hand for a function's inputs and validate good and bad data against it | 1.2 | 1 | 1 | 1.5 | 0.5 | 0.5 | 4.5 | R2 |
| 1.4 | Async code (code that starts slow work and does other things while it waits)<br>`1.4-async-python` | Run several slow calls at the same time with a timeout, and handle one of them failing | 1.1 | 1.5 | 1.5 | 2 | 1 | 0.5 | 6.5 | R1 |
| 1.5 | Calling HTTP APIs (asking another program for data over the web): requests, responses, status codes, headers, timeouts<br>`1.5-calling-http-apis` | Write a small client for a mock API that sends JSON, reads the reply and handles error codes and timeouts | 1.3 | 1 | 1 | 1.5 | 1 | 0.5 | 5 | R1, R2 |
| 1.6 | Environment variables (settings kept outside the code) and secrets (keys and passwords)<br>`1.6-env-vars-and-secrets` | Load an API key from the environment, fail clearly when it is missing, and show that it never appears in code, logs or error text | 1.5 | 0.5 | 0.5 | 1 | 0.5 | 0.5 | 3 | R5, P4 |
| 1.7 | How large language models work: training, predicting the next token, sampling, why a model can state false things<br>`1.7-how-llms-work` | Explain in your own words, with a diagram, how a model turns a prompt into an answer, and predict how a sampling setting changes the output | — | 2 | 0.5 | 0.5 | 0.5 | 0.5 | 4 | R1 |
| 1.8 | Tokens (the pieces of text a model reads and writes) and context windows (the limited amount of text a model can see at once)<br>`1.8-tokens-and-context-windows` | Count the tokens of a prompt, estimate whether a conversation fits the context window, and show what happens when it does not | 1.6, 1.7 | 1 | 1 | 1 | 0.5 | 0.5 | 4 | R7 |
| 1.9 | Prompt basics: clear instructions, context, examples, asking for a format, testing a prompt<br>`1.9-prompt-basics` | Rewrite a vague prompt into a clear one and show, over repeated runs, that the output became more consistent | 1.6, 1.8 | 1.5 | 1 | 1.5 | 0.5 | 0.5 | 5 | R3 |
| | **Topic totals** | | | 10.5 | 8.5 | 11.5 | 5.5 | 4.5 | 40.5 | |

**Module lab 1 (4 h estimated)** — folder `module-lab`. Build a command-line program that sends a prompt to a model over HTTP using async code, reads the key from an environment variable, checks the reply against a JSON schema, loads it into a typed data model, prints the token count, and has automated tests. Needs 1.1–1.9.

**Essential companions:** Anthropic prompt engineering interactive tutorial (https://github.com/anthropics/prompt-eng-interactive-tutorial), for 1.9. It was written for older Claude models; expect some outputs to differ.

## Module 2 — Claude API and the agent loop (49 h estimated)

Folder: `02-claude-api`.

| ID | Topic (folder slug) | Outcome — can do without help | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 2.1 | Messages, roles, system prompts (standing instructions for the model), request settings, stop reasons (why the model stopped writing)<br>`2.1-messages-and-system-prompts` | Write a script that holds a multi-turn conversation with a system prompt and reports why the model stopped each time | 1.5, 1.6, 1.9 | 1.5 | 1 | 1.5 | 0.5 | 0.5 | 5 | R1, R3 |
| 2.2 | Tool use and the hand-written agent loop (a tool is a function the model can ask your code to run; the loop repeats "model asks → code runs → result goes back" until the task is done). **Extended:** strict tool use, tool choice, parallel tool calls, error results, writing tool descriptions the model picks correctly, the SDK tool runner<br>`2.2-tool-use-agent-loop` | Define two tools and write the loop that runs them until the task is done, with no framework; handle parallel calls and tool errors | 2.1, 1.3 | 2.5 | 1.5 | 3.5 | 2 | 1 | 10.5 | R1, R2 |
| 2.3 | Structured output (answers in a fixed, checkable shape)<br>`2.3-structured-output` | Make the loop return data that passes validation against a data model, and recover when it does not | 2.2, 1.2 | 1 | 1 | 1.5 | 0.5 | 0.5 | 4.5 | R1 |
| 2.4 | Errors, retries and rate limits (a cap on how many requests you may send in a period)<br>`2.4-errors-retries-rate-limits` | Make the loop survive failed calls, bad tool input and rate limits, with retries that wait longer each time and a hard stop | 2.2, 1.5 | 1 | 1 | 1.5 | 1 | 0.5 | 5 | R1, R8 |
| 2.5 | Streaming (receiving the answer piece by piece)<br>`2.5-streaming` | Stream a response that includes tool calls and show progress to a user | 2.2, 1.4 | 1 | 1 | 1.5 | 0.5 | 0.5 | 4.5 | R1 |
| 2.6 | Prompt caching (paying less for repeated prompt text) and token counting<br>`2.6-prompt-caching-and-token-counting` | Measure tokens and cost per run, add caching, and show the before and after numbers you measured | 2.2, 1.8 | 1.5 | 1 | 1.5 | 0.5 | 0.5 | 5 | R7 |
| 2.7 | **New.** Extended thinking (letting the model reason step by step before answering) and effort, images, PDFs and citations (answers that point to the exact source passage)<br>`2.7-thinking-vision-citations` | Turn thinking on and off for one task and report measured cost, latency and correctness; answer a question from a PDF with citations | 2.3, 2.6 | 1.5 | 1 | 1.5 | 0.5 | 0.5 | 5 | R1, R7, P3 |
| 2.8 | **New.** Server-side and built-in tools (tools the provider runs for you, such as web search and code execution), tool search for large tool sets, and computer use as awareness only<br>`2.8-server-and-built-in-tools` | Add web search and code execution to the 2.2 loop, explain which side runs each tool and what it costs, and use tool search with a large tool set | 2.2, 2.6 | 1.5 | 1 | 1.5 | 0.5 | 0.5 | 5 | R2, R7 |
| | **Topic totals** | | | 11.5 | 8.5 | 14 | 6 | 4.5 | 44.5 | |

**Module lab 2 (4.5 h estimated)** — folder `module-lab`. Build a command-line research-notes assistant on your own loop: three tools called in parallel where possible, one server-side tool, a validated structured result, retries, streamed progress, caching, and a cost-per-run line at the end. Needs 2.1–2.8.

**Essential companions:** Anthropic Academy "Building with the Claude API" (https://academy.claude.com/courses/building-with-the-claude-api); Anthropic Academy "Tool use with the Messages API" (https://academy.claude.com/courses/tool-use-with-the-messages-api).

## Module 3 — Claude Code in depth (29.5 h estimated)

Folder: `03-claude-code`.

| ID | Topic (folder slug) | Outcome — can do without help | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 3.1 | Claude Code basics: setup, a first session, the built-in tools, a daily working routine. **Extended:** the explore-plan-code-commit routine, effort level<br>`3.1-claude-code-basics` | Set up Claude Code in a new project and complete a small change from request to checked result, naming each built-in tool it used | 1.1, 1.9 | 1.5 | 1.5 | 1 | 0.5 | 0.5 | 5 | R1 |
| 3.2 | How Claude Code works inside: the loop, built-in tools, the context window, sessions<br>`3.2-claude-code-internals` | Draw and explain what happens between typing a request and a file being edited, and link each step to your 2.2 loop | 3.1, 2.2 | 1.5 | 1 | 1 | 0.5 | 0.5 | 4.5 | R1 |
| 3.3 | CLAUDE.md (the instruction file Claude Code reads at the start of a session), memory files and instruction design. **Extended:** steering long sessions, managing context inside a session<br>`3.3-claude-md-and-memory` | Write a CLAUDE.md for a new repository and show, with a before and after test, that it changes behaviour consistently | 3.2 | 2 | 1 | 2 | 0.5 | 0.5 | 6 | R3 |
| 3.4 | Settings, permission modes and permission rules (what the agent may do without asking)<br>`3.4-settings-and-permissions` | Configure a project so the agent can do its job and nothing more, and prove a blocked action is blocked | 3.2 | 1.5 | 1 | 1.5 | 1 | 0.5 | 5.5 | R5 |
| 3.5 | Scripted runs: running Claude Code with no person at the keyboard. **Extended:** scheduled runs, verifying work done with nobody watching<br>`3.5-scripted-runs` | Run Claude Code from a script, capture structured output and handle failure; schedule a run and check its result afterwards | 3.4, 1.3 | 1.5 | 1 | 2 | 0.5 | 0.5 | 5.5 | R4 |
| | **Topic totals** | | | 8 | 5.5 | 7.5 | 3 | 2.5 | 26.5 | |

**Module lab 3 (3 h estimated)** — folder `module-lab`. Prepare a small sample repository for Claude Code from nothing: CLAUDE.md, permission rules, and a scripted run that writes a structured report. Show one action being blocked. Needs 3.1–3.5.

**Essential companions:** Anthropic Academy "Claude Code 101" (https://academy.claude.com/courses/claude-code-101) and "Claude Code in action" (https://academy.claude.com/courses/claude-code-in-action).

## Module 4 — Extending Claude Code (33 h estimated)

Folder: `04-extending-claude-code`.

| ID | Topic (folder slug) | Outcome — can do without help | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 4.1 | Skills (packaged instructions Claude loads when a task needs them). **Extended:** progressive disclosure (loading detail only when needed), multi-file skills, skills in the API and Agent SDK, troubleshooting<br>`4.1-skills` | Write a skill from a blank file, with a description that triggers at the right time, and test that it does | 3.3 | 2 | 1 | 2.5 | 0.5 | 0.5 | 6.5 | R2, R3 |
| 4.2 | Slash commands (a saved prompt you start by typing `/name`)<br>`4.2-slash-commands` | Add a custom command with arguments and explain when a command is better than a skill | 4.1 | 1 | 0.5 | 1 | 0.5 | 0.5 | 3.5 | R2 |
| 4.3 | Subagents (a helper agent with its own instructions, tools and context)<br>`4.3-subagents` | Build two subagents with separate instructions and tool limits, and explain what context each one does and does not see | 4.1, 3.4 | 1.5 | 1 | 2 | 1 | 0.5 | 6 | R1, R2, R3 |
| 4.4 | Hooks (scripts that run automatically at set points, such as before a tool call)<br>`4.4-hooks` | Write hooks that block a risky action, log every tool call and run a check after an edit | 3.4, 1.3 | 2 | 1.5 | 2.5 | 1 | 1 | 8 | R2, R5 |
| 4.5 | **New.** Plugins (one installable package of skills, commands, subagents, hooks and MCP servers): packaging and sharing extensions with a team<br>`4.5-plugins` | Package the Lab 4 kit as a plugin, install it in a fresh repository and show it works | 4.1, 4.2, 4.3, 4.4 | 1 | 1 | 1.5 | 0.5 | 0.5 | 4.5 | R2, R9 |
| | **Topic totals** | | | 7.5 | 5 | 9.5 | 3.5 | 3 | 28.5 | |

**Module lab 4 (4.5 h estimated)** — folder `module-lab`. Build an extension kit for the module 3 repository: one skill, one command, two subagents and three hooks that work together on one task, shipped as a plugin. Needs 4.1–4.5.

**Essential companions:** Anthropic Academy "Introduction to agent skills" (https://academy.claude.com/courses/introduction-to-agent-skills) and "Introduction to subagents" (https://academy.claude.com/courses/introduction-to-subagents).

## Module 5 — MCP (53.5 h estimated)

Folder: `05-mcp`. MCP (Model Context Protocol) is a standard way to connect agents to tools and data. Rows are in build order: 5.8 comes before 5.6, because remote servers need the transport detail.

| ID | Topic (folder slug) | Outcome — can do without help | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 5.1 | MCP architecture: host, client, server, transports (how messages travel), and the three building blocks: tools, resources, prompts<br>`5.1-mcp-architecture` | Explain the message flow of one tool call from agent to server and back, with a sequence diagram | 2.2 | 1.5 | 0.5 | 1 | 0.5 | 0.5 | 4 | R2, P1 |
| 5.2 | Using existing MCP servers: connecting, configuring, inspecting what a server offers<br>`5.2-use-mcp-servers` | Connect an existing server to Claude Code, list what it offers, limit which of its tools may run, and find the cause when a connection fails | 5.1, 3.4 | 1 | 1 | 1 | 0.5 | 0.5 | 4 | R2, P1 |
| 5.3 | Build an MCP server that offers tools. **Extended:** debugging with MCP Inspector (the standard tool for calling a server by hand)<br>`5.3-build-mcp-server` | Build a server that wraps a mock internal API, with input validation and clear errors, and use it from Claude Code | 5.2, 1.2, 1.3, 1.4 | 2 | 2 | 3 | 1.5 | 1 | 9.5 | R2, P1 |
| 5.4 | Resources (read-only data) and prompts (reusable templates)<br>`5.4-mcp-resources-and-prompts` | Add resources and prompts to the server and say when each fits better than a tool | 5.3 | 1 | 1 | 1.5 | 0.5 | 0.5 | 4.5 | R2, P1 |
| 5.5 | Build an MCP client<br>`5.5-build-mcp-client` | Write a client that connects to your server, lists what it offers and feeds its tools into your 2.2 loop | 5.3, 2.2 | 1.5 | 1 | 2 | 1 | 0.5 | 6 | R2 |
| 5.8 | **New.** Advanced MCP: sampling (the server asks the client's model for a completion), roots, log and progress notifications, local (stdio) and Streamable HTTP transports, stateful and stateless servers, changes in the current spec<br>`5.8-advanced-mcp-protocol` | Add progress notifications and one sampling call to the 5.3 server, run it over both transports, and explain what changes when the server holds no session state | 5.4, 5.5 | 1.5 | 1 | 2 | 0.5 | 0.5 | 5.5 | R2, P1 |
| 5.6 | Remote servers and authentication (proving who is calling). **Extended:** the current MCP authorization flow (OAuth 2.1, client registration as the current spec describes it, what is deprecated), tested with Inspector<br>`5.6-remote-mcp-and-auth` | Run the server over the network, require authentication, and show an unauthenticated call being refused | 5.3, 5.8, 1.5, 1.6 | 2 | 1.5 | 2.5 | 1 | 0.5 | 7.5 | R2, R5, P1 |
| 5.7 | Testing and securing MCP servers. **Extended:** named MCP attacks (confused deputy, token passthrough, SSRF, mix-up, local server compromise) and one fix for each<br>`5.7-mcp-testing-and-security` | Write automated tests for the server, list its main risks, and fix one of them | 5.3, 5.6 | 2 | 1 | 2.5 | 0.5 | 0.5 | 6.5 | R2, R5, P1, P4 |
| | **Topic totals** | | | 12.5 | 9 | 15.5 | 6 | 4.5 | 47.5 | |

**Module lab 5 (6 h estimated)** — folder `module-lab`. Build an MCP server for a mock ticketing system with tools, resources and prompts; add progress notifications; run it remotely over Streamable HTTP with authentication; call it from your own client; cover it with tests. Needs 5.1–5.8.

**Essential companions:** Anthropic Academy "Introduction to MCP" (https://academy.claude.com/courses/introduction-to-model-context-protocol) and "MCP: Advanced topics" (https://academy.claude.com/courses/model-context-protocol-advanced-topics); MCP project documentation on Authorization and Security Best Practices for the current spec (index: https://modelcontextprotocol.io/llms.txt), for 5.6 and 5.7.

## Module 6 — Agent SDK and agent architecture (57.5 h estimated)

Folder: `06-agent-sdk`. The Agent SDK is a library that gives your own program the same agent loop and tools that Claude Code uses. Rows are in build order: 6.7 comes before 6.6.

| ID | Topic (folder slug) | Outcome — can do without help | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 6.1 | Agent SDK basics: one agent, built-in tools, options, permissions<br>`6.1-agent-sdk-basics` | Build a single agent in code that finishes a real file-based task under restricted permissions | 2.2, 3.4 | 2 | 1.5 | 2.5 | 1 | 1 | 8 | R1, R5 |
| 6.2 | Custom tools, MCP servers and hooks inside an SDK agent (note: also show how skills load in an SDK agent)<br>`6.2-sdk-tools-mcp-hooks` | Give the agent your own tools and your module 5 server, and add a hook that logs calls and can block them | 6.1, 4.4, 5.3 | 1.5 | 1 | 2.5 | 1 | 1 | 7 | R1, R2 |
| 6.3 | Sessions and state (what the agent keeps so it can carry on later): saving, resuming, recovering<br>`6.3-sessions-and-state` | Stop an agent mid-task, restart the program, and have it continue correctly | 6.1 | 1.5 | 1 | 2 | 1 | 0.5 | 6 | R1 |
| 6.4 | Workflow and agent patterns: fixed chains, routing, parallel steps, a checker that reviews a writer, and the free-running agent. **Extended:** planning (plan, then execute) and reflection as named patterns<br>`6.4-workflow-and-agent-patterns` | Build the same task as a fixed workflow and as an agent, and compare them on cost, speed and correctness | 6.1, 2.3 | 2.5 | 1 | 2.5 | 0.5 | 0.5 | 7 | R1 |
| 6.5 | Choosing the architecture: fixed workflow, single agent or multi-agent<br>`6.5-choosing-architecture` | Take three problems, pick the simplest design that works for each, and defend each choice in a decision record | 6.4 | 1.5 | 0.5 | 2 | 0.5 | 1 | 5.5 | R1, R9 |
| 6.7 | **New. Emerging.** Managed Agents (agents the provider hosts and runs for you) and choosing the right Claude surface: Claude Code, Agent SDK, Client SDK or Managed Agents<br>`6.7-managed-agents-and-surfaces` | Run the Lab 6 task as a Managed Agent and write a decision record comparing it with the SDK version | 6.3, 6.5 | 1 | 1 | 1.5 | 0.5 | 0.5 | 4.5 | R1, R9 |
| 6.6 | Multi-agent orchestration: a lead agent with workers, handoffs, parallel work<br>`6.6-multi-agent-orchestration` | Build a lead agent with two workers, with clear contracts between them, and handle one worker failing | 6.2, 6.5, 4.3 | 2.5 | 1.5 | 3.5 | 1.5 | 1 | 10 | R1, R2 |
| 6.8 | **New.** Other agent frameworks (for example LangGraph, CrewAI) and A2A (an agent-to-agent protocol): reading them and comparing them<br>`6.8-other-frameworks-and-a2a` | Rebuild one small workflow in LangGraph, compare it with the SDK version, and explain in interview terms when each fits | 6.6 | 1 | 1 | 1.5 | 0.5 | 0.5 | 4.5 | R1, R9 |
| | **Topic totals** | | | 13.5 | 8.5 | 18 | 6.5 | 6 | 52.5 | |

6.5 comes before 6.6 on purpose. `MASTER.md` says not to use multi-agent where a simpler design is better, so the choice is taught before the technique.

**Module lab 6 (5 h estimated)** — folder `module-lab`. Build a support-triage agent: first as one agent with custom tools, your MCP server, a logging hook and resume after restart; then write a decision record on whether multi-agent is justified, build the lead-and-workers version, and compare the two. Needs 6.1–6.6 (6.7 and 6.8 are not required by the lab; 6.7 reuses the lab task). Module labs 9, 10, 11 and 13 reuse this agent.

**Essential companions:** Agent SDK overview (https://code.claude.com/docs/en/agent-sdk/overview) and the `claude_agent_sdk` notebooks in the Claude cookbooks (https://github.com/anthropics/claude-cookbooks); "Building effective agents" (https://www.anthropic.com/engineering/building-effective-agents), for 6.4–6.5.

## Before Project 1 — four early topics (26.5 h estimated)

Build 9.1, 9.2, 8.1 and 10.1 now, in that order. Their rows and hours stay in modules 9, 8 and 10 below; they are counted once.

## Module 7 — Project 1: Agentic QA Engineering Platform (27 h estimated)

Folder: `07-project-1-agentic-qa-platform`. Depends on modules 1–6 and the four early topics. This is the "meaningful working implementation within the first 30 days" from `MASTER.md` (see the calendar views for what pace that needs). Multiple agents, automation tools and MCP. Synthetic data and mock APIs where real systems are not available.

| ID | Milestone (folder slug) | Outcome | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 7.1 | Design<br>`7.1-design` | Business problem, architecture and sequence diagrams, agents, tools, MCP integrations, context flow, memory, security, evaluation metrics and pass criteria, and a decision record for why each agent exists | 6.5, 6.6, 9.2, 8.1, 10.1 | 1 | 0 | 3.5 | 0 | 0.5 | 5 | R1, R9 |
| 7.2 | Build<br>`7.2-build` | Working platform: at least one MCP server you wrote, automation tools, and the agents from the design | 7.1, 5.3 | 0 | 0 | 12 | 3 | 1.5 | 16.5 | R1, R2, P1 |
| 7.3 | Prove and document<br>`7.3-prove-and-document` | Automated tests, a first set of test tasks with pass criteria, README and a short demo | 7.2 | 0 | 0 | 4 | 1 | 0.5 | 5.5 | R6, R9 |
| | **Totals** | | | 1 | 0 | 19.5 | 4 | 2.5 | 27 | |

The project is used again as the exercise target in 9.4, so it gets measured and improved after it is built.

## Module 8 — Context engineering, memory, RAG, vector databases (56 h estimated)

Folder: `08-context-memory-rag`. RAG (retrieval-augmented generation) means fetching relevant text first, then answering from it. 8.1 is built early, before Project 1.

| ID | Topic (folder slug) | Outcome — can do without help | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 8.1 | *(built before 7.1)* Context engineering (choosing what goes into the context window, and when): budgeting, compaction (summarising old history), loading information only when needed, trimming tool results. **Extended:** context rot (quality dropping as context grows), the agent harness, structured note-taking, subagents as context isolation<br>`8.1-context-engineering` | Take an agent that fails on a long task and make it finish by changing only what goes into context | 6.1, 2.6 | 2.5 | 1 | 3 | 1 | 1 | 8.5 | R3, R7, P3 |
| 8.2 | Memory: within a task, across sessions, and what should never be stored. **Extended:** memory types (semantic, episodic, procedural), extraction and consolidation, the memory tool<br>`8.2-agent-memory` | Add memory that survives a restart and show it being read, updated and corrected | 6.3, 8.1 | 2 | 1 | 2.5 | 1 | 0.5 | 7 | P3 |
| 8.3 | Embeddings (a list of numbers that stands for the meaning of a text) and similarity<br>`8.3-embeddings` | Turn a set of texts into embeddings, rank them against a question, and explain why a given text ranked where it did | 1.5, 1.8 | 1.5 | 1 | 1.5 | 0.5 | 0.5 | 5 | P3 |
| 8.4 | Vector databases (a store built to search embeddings quickly): indexing, filters, updates<br>`8.4-vector-databases` | Index a document set, search it with a filter, update and delete entries, and explain the speed-against-accuracy trade-off of the index | 8.3 | 1.5 | 1 | 2 | 0.5 | 0.5 | 5.5 | P3 |
| 8.5 | The RAG pipeline: chunking (splitting documents into pieces), retrieval, answering with citations<br>`8.5-rag-pipeline` | Build retrieval end to end over a synthetic document set, with answers that cite the chunks they used | 8.4, 2.1 | 2 | 1.5 | 2.5 | 1 | 1 | 8 | P3 |
| 8.6 | RAG evaluation: a golden dataset (questions with known correct answers and sources), retrieval measures, checking that answers are grounded in the retrieved text<br>`8.6-rag-evaluation` | Build a golden dataset for your pipeline and report retrieval quality and answer groundedness as numbers you measured | 8.5 | 1.5 | 1 | 2 | 0.5 | 0.5 | 5.5 | P3, R6 |
| 8.7 | Hybrid search (keyword search plus meaning search) and reranking (a second pass that re-orders results by relevance). **Extended:** contextual retrieval (adding context to each chunk before indexing)<br>`8.7-hybrid-search-and-reranking` | Add hybrid search and a reranker, and show the measured effect of each on your 8.6 dataset | 8.6 | 2 | 1 | 2.5 | 0.5 | 0.5 | 6.5 | P3 |
| 8.8 | Agent-driven retrieval: giving the agent a search tool instead of a fixed pipeline<br>`8.8-agentic-retrieval` | Give an agent a search tool, and compare it with the fixed pipeline on the same dataset for quality, cost and speed | 8.7, 6.2 | 1 | 1 | 2 | 0.5 | 0.5 | 5 | P3, R6 |
| | **Topic totals** | | | 14 | 8.5 | 18 | 5.5 | 5 | 51 | |

**Module lab 8 (5 h estimated)** — folder `module-lab`. Build a question-answering agent over a synthetic policy document set: chunking, hybrid search, reranking, cited answers, memory across sessions, a context budget, and a golden dataset with measured results. Needs 8.1–8.8.

**Essential companions:** "Effective context engineering for AI agents" (https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents), for 8.1; "Introducing Contextual Retrieval" (https://www.anthropic.com/news/contextual-retrieval), for 8.7.

## Module 9 — Evaluation, trajectory analysis, observability (38.5 h estimated)

Folder: `09-evaluation-and-observability`. 9.1 and 9.2 are built early, before Project 1.

| ID | Topic (folder slug) | Outcome — can do without help | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 9.1 | *(built before 7.1)* Evaluation fundamentals: task sets, pass criteria, the four measures (accuracy, reliability, latency, cost), why one run proves little<br>`9.1-evaluation-fundamentals` | Write a task set with pass criteria for a small agent and score it by hand over repeated runs | 2.3 | 1.5 | 1 | 1.5 | 0.5 | 0.5 | 5 | R6, P2 |
| 9.2 | *(built before 7.1)* Graders (the code or model that decides pass or fail): code checks, a model as judge, human review<br>`9.2-graders-and-model-judges` | Write a code grader and a model-judge grader for the same task, and measure how often the judge agrees with your own labels | 9.1 | 1.5 | 1 | 2 | 1 | 0.5 | 6 | R6, P2 |
| 9.3 | The agent evaluation harness (a program that runs an agent many times and scores it), and when an existing evaluation framework is the better choice<br>`9.3-agent-evaluation-harness` | Write a harness from scratch that runs an agent many times and reports accuracy, reliability, latency and cost; then say what a framework would add | 9.2, 6.1 | 1.5 | 1.5 | 3 | 1 | 0.5 | 7.5 | R6, P2 |
| 9.4 | Trajectory analysis (judging the steps and tool calls an agent took, not only its final answer). **Extended:** tool-call, router and multi-turn evaluation<br>`9.4-trajectory-analysis` | Record trajectories from Project 1, find a wasteful or wrong path, fix it and show the measured change | 9.3, 7.2 | 2 | 1 | 2.5 | 1 | 0.5 | 7 | R6, R8, P2 |
| 9.5 | Observability: structured logs, traces (the linked record of every step in one run), metrics, and tracing tools. **Extended:** OpenTelemetry GenAI conventions (a shared naming standard for model-call traces) and one real tracing tool, named only after the Resource Researcher verifies it<br>`9.5-observability-and-tracing` | Add tracing to an agent so any failed run can be followed from request to cause | 6.2 | 2.5 | 1.5 | 3 | 1 | 1 | 9 | R8, P2 |
| | **Topic totals** | | | 9 | 6 | 12 | 4.5 | 3 | 34.5 | |

**Module lab 9 (4 h estimated)** — folder `module-lab`. Build an evaluation and tracing kit for the module lab 6 agent: task set, two graders, repeated runs, trajectory review and traces, ending in a one-page results report. Needs 9.1–9.5.

**Essential companions:** DeepLearning.AI with Arize, "Evaluating AI Agents" (https://www.deeplearning.ai/short-courses/evaluating-ai-agents/). Free status is marked "limited time during beta".

## Module 10 — Guardrails and security (50.5 h estimated)

Folder: `10-guardrails-and-security`. A guardrail is a control that limits what an agent can do. 10.1 is built early, before Project 1. 10.8 sits after 10.3.

| ID | Topic (folder slug) | Outcome — can do without help | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 10.1 | *(built before 7.1)* Threat model (a written list of what could go wrong and who could cause it) for agents: prompt injection (hostile text that tries to give the agent orders), too much authority, data leaving the system. **Extended:** mapped to the OWASP Top 10 for LLM Applications and for Agentic Applications; supply-chain risk of third-party skills, plugins and MCP servers; a small automated attack suite reused in 10.5<br>`10.1-agent-threat-model` | Write a threat model for one of your agents and demonstrate one attack working against it | 6.2, 5.7 | 2.5 | 1.5 | 2 | 0.5 | 0.5 | 7 | R5, R10, P4 |
| 10.2 | Secure coding for tools: validating input, unsafe commands and file paths, secrets, safe error messages<br>`10.2-secure-tool-coding` | Review a tool and an MCP server for security faults, fix them, and add a test that proves each fix | 10.1, 5.3 | 1.5 | 1 | 2 | 1 | 0.5 | 6 | R5, P4 |
| 10.3 | Permission models and least-privilege tool access (each agent gets only the access its job needs). **Extended:** agent identity (giving an agent its own identity for access control)<br>`10.3-least-privilege-permissions` | Redesign a multi-agent system's tool access so each agent has the minimum, and prove a denied call is denied | 10.1, 3.4 | 2 | 1 | 2 | 0.5 | 0.5 | 6 | R5, P4 |
| 10.8 | **New.** Output guardrails (checks on what the agent says and does before it reaches anyone): PII (personal data) leaks, grounding checks, staying on topic, improper output handling<br>`10.8-output-guardrails` | Add checks that block a PII leak and an ungrounded answer in the Lab 6 agent, and measure false blocks on the eval set | 10.2, 9.2 | 1.5 | 1 | 1.5 | 0.5 | 0.5 | 5 | R5, R10, P4 |
| 10.4 | Docker basics (Docker packages a program with everything it needs into a container, an isolated box it runs in): images, containers, files, network<br>`10.4-docker-basics` | Write the build file for a small Python program, run it as a container, and control which files and network it can reach | 1.1, 1.6 | 1.5 | 1.5 | 1.5 | 1 | 0.5 | 6 | R4, P4 |
| 10.5 | Sandboxing (running the agent where it cannot reach what it should not)<br>`10.5-sandboxing` | Run an agent with limited files and network, and show the 10.1 attack now fails | 10.1, 10.4 | 1.5 | 1 | 2 | 1 | 0.5 | 6 | R5, P4 |
| 10.6 | Human-in-the-loop approvals (a person must say yes before a risky action)<br>`10.6-human-approval` | Add an approval gate before risky actions, including what happens on refusal and on no reply | 10.3, 4.4 | 1 | 1 | 1.5 | 0.5 | 0.5 | 4.5 | R5 |
| 10.7 | Audit logging (a record of who did what, and when, that cannot be quietly changed)<br>`10.7-audit-logging` | Add an audit log that answers "who approved what, when, and what did the agent do", and keeps secrets and personal data out of it | 10.6, 9.5 | 1 | 1 | 1.5 | 0.5 | 0.5 | 4.5 | R5, R10, P6 |
| | **Topic totals** | | | 12.5 | 9 | 14 | 5.5 | 4 | 45 | |

Docker basics sit here, not in module 13, because sandboxing (10.5) needs containers. Module 13 builds on it.

**Module lab 10 (5.5 h estimated)** — folder `module-lab`. Harden the module lab 6 agent: threat model, one working attack, least-privilege tool access, an output guardrail, a sandbox, an approval gate and an audit log. Finish by showing the attack now fails. Needs 10.1–10.8.

**Essential companions:** OWASP Top 10 for LLM Applications (https://genai.owasp.org/llm-top-10/) and OWASP Top 10 for Agentic Applications 2026 (https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/), for 10.1; Claude Code Security docs (https://code.claude.com/docs/en/security).

## Module 11 — Cost, performance and reliability (23.5 h estimated)

Folder: `11-cost-and-performance`.

| ID | Topic (folder slug) | Outcome — can do without help | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 11.1 | Measuring cost and latency (how long a task takes) per task<br>`11.1-measuring-cost-and-latency` | Produce a cost and latency report per task for an agent, broken down by step | 9.3, 2.6 | 1 | 1 | 1.5 | 0.5 | 0.5 | 4.5 | R6, R7 |
| 11.2 | Model selection: matching each step to the cheapest model that still passes<br>`11.2-model-selection` | Move one step of an agent to a cheaper model without losing quality, proven by your evaluation set | 11.1 | 1 | 0.5 | 1.5 | 0.5 | 0.5 | 4 | R7 |
| 11.3 | Cutting tokens and latency: caching, context trimming, parallel work, batch work (sending many requests together when no one is waiting)<br>`11.3-token-and-latency-optimisation` | Apply two optimisations to an agent and report the measured effect of each | 11.1, 8.1 | 1.5 | 1 | 2 | 1 | 0.5 | 6 | R7 |
| 11.4 | Improving accuracy and reliability from evaluation results: prompt and tool-description fixes, retries, fallbacks (a second route when the first fails)<br>`11.4-accuracy-and-reliability` | Take a failing evaluation result, find the cause, change one thing, and show the measured improvement without a cost surprise | 9.4, 11.1 | 1.5 | 1 | 2 | 1 | 0.5 | 6 | R6, R8 |
| | **Topic totals** | | | 5 | 3.5 | 7 | 3 | 2 | 20.5 | |

**Module lab 11 (3 h estimated)** — folder `module-lab`. Write an optimisation report for the module lab 6 agent: a measured baseline, three changes, and the measured effect of each on accuracy, cost and latency. Needs 11.1–11.4.

## Module 12 — Project 3: Enterprise Knowledge Agent (27.5 h estimated)

Folder: `12-project-3-enterprise-knowledge-agent`. Depends on modules 8–11. Shows RAG, memory, context engineering, permissions and observability in one system. Uses a synthetic document set with made-up sensitive records, so data-handling rules can be shown without real data.

| ID | Milestone (folder slug) | Outcome | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 12.1 | Design<br>`12.1-design` | Business problem, architecture, agents, tools, MCP integrations, context flow, memory design, who may see which documents, evaluation metrics | 8.8, 10.3 | 1 | 0 | 3.5 | 0 | 0.5 | 5 | P3, R5, R9 |
| 12.2 | Build<br>`12.2-build` | Working agent: retrieval, memory, per-user document permissions, tracing | 12.1, 9.5, 8.2 | 0 | 0 | 12 | 3 | 1.5 | 16.5 | R1, P3, R5 |
| 12.3 | Prove and document<br>`12.3-prove-and-document` | Evaluation results you ran, cost report, audit log sample, README and diagrams | 12.2, 11.1, 10.7 | 0 | 0 | 4.5 | 1 | 0.5 | 6 | R6, R7, R8, R9 |
| | **Totals** | | | 1 | 0 | 20 | 4 | 2.5 | 27.5 | |

## Module 13 — CI/CD, Docker, deployment, production monitoring (61 h estimated)

Folder: `13-cicd-and-deployment`. CI/CD is the automated pipeline that tests and ships code each time it changes. 13.10 sits after 13.4.

| ID | Topic (folder slug) | Outcome — can do without help | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 13.1 | Git (a tool that records every change to code) and pull requests (a proposed change that others review before it is merged)<br>`13.1-git-and-pull-requests` | Create a repository, work on a branch, open a pull request, resolve a conflict and undo a bad change | 1.1 | 1 | 1 | 1 | 0.5 | 0.5 | 4 | R4 |
| 13.2 | CI pipeline basics: triggers, jobs, steps, pipeline secrets, failing a build<br>`13.2-ci-pipeline-basics` | Build a pipeline that runs the tests on every change and blocks a failing one | 13.1 | 1.5 | 1 | 1.5 | 1 | 0.5 | 5.5 | R4 |
| 13.3 | Packaging agent services with Docker: an agent and its MCP server as containers that start together<br>`13.3-containerise-agent-services` | Package an agent and its MCP server as containers that start with one command and take their settings from the environment | 10.4, 6.2 | 1 | 1 | 2 | 1 | 0.5 | 5.5 | R4, P1 |
| 13.4 | Claude Code in a CI pipeline: code review and test generation<br>`13.4-ci-code-review-and-tests` | Build a pipeline where an agent reviews each change and posts findings, and proposes tests, with tight permissions and a spending limit | 13.2, 3.5, 3.4 | 2 | 1.5 | 2.5 | 1 | 1 | 8 | R4, R5 |
| 13.10 | **New.** Evaluation gates in CI: run the eval set on every change, fail the build on a regression (a drop against the stored baseline), track drift<br>`13.10-eval-gates-in-ci` | A pipeline job that runs the 9.3 harness on a sample, compares with the stored baseline and blocks a planted regression, within a spending limit | 13.2, 9.3 | 1 | 1 | 1.5 | 0.5 | 0.5 | 4.5 | R4, R6, R8 |
| 13.5 | Claude Code in a CI pipeline: refactoring (improving code without changing what it does), documentation and migration jobs<br>`13.5-ci-refactor-docs-migration` | Build one scheduled or on-demand job that makes a change, proves it with tests and opens a pull request for a person to approve | 13.4 | 1.5 | 1 | 2 | 0.5 | 0.5 | 5.5 | R4 |
| 13.6 | Cloud basics for agent engineers: accounts, identity and access (who may do what), regions, spending alerts<br>`13.6-cloud-basics` | Set up a least-privilege identity for a service and a spending alert, and explain what each permission allows | 1.6 | 1.5 | 1 | 1 | 0.5 | 0.5 | 4.5 | R4, P5 |
| 13.7 | Deploying an agent service: configuration, secrets, health checks (an automatic "are you alive" test), rollback (returning to the last good version)<br>`13.7-deploy-agent-service` | Deploy an agent and a remote MCP server to a hosted environment and roll back a bad release | 13.3, 13.6, 5.6 | 1.5 | 1.5 | 2.5 | 1 | 0.5 | 7 | R4, R8, P1 |
| 13.8 | Production monitoring: dashboards and alerts on error rate, latency and cost<br>`13.8-production-monitoring` | Set alerts on error rate, latency and cost for a deployed agent and show one alert firing | 13.7, 9.5 | 1.5 | 1 | 2 | 0.5 | 0.5 | 5.5 | R8, P2 |
| 13.9 | Debugging production failures and continuous improvement: runbooks (written steps for handling a failure), incident reviews, turning failures into evaluation tasks<br>`13.9-production-debugging` | Diagnose a planted failure from traces alone, write the runbook entry, and add the failure to the evaluation set | 13.8, 9.4 | 1 | 1 | 1.5 | 1.5 | 0.5 | 5.5 | R8 |
| | **Topic totals** | | | 13.5 | 11 | 17.5 | 8 | 5.5 | 55.5 | |

13.6 and 13.7 may need a cloud account and may cost money. 13.10 runs the eval set in a pipeline, which spends model calls on every change. Nothing is set up without your approval (open point 5).

**Module lab 13 (5.5 h estimated)** — folder `module-lab`. Ship the module lab 5 server and the module lab 6 agent: a repository, a pipeline that runs tests, an agent review and an eval gate, containers, a deployment, alerts, then a planted failure that you diagnose and roll back. Needs 13.1–13.10.

**Essential companions:** Claude Code GitHub Actions docs (https://code.claude.com/docs/en/github-actions), for 13.4–13.5.

## Module 14 — Project 2: Autonomous Developer Assistant (25.5 h estimated)

Folder: `14-project-2-developer-assistant`. Depends on modules 4, 10 and 13. Code review, repository integration, hooks and CI/CD.

| ID | Milestone (folder slug) | Outcome | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 14.1 | Design<br>`14.1-design` | Business problem, architecture, agents, tools, MCP integrations, context flow, memory, where a fixed workflow is enough and where an agent is needed, security model, evaluation metrics | 13.4, 10.6, 6.5 | 1 | 0 | 3 | 0 | 0.5 | 4.5 | R1, R4, R9 |
| 14.2 | Build<br>`14.2-build` | Assistant that reviews changes, proposes tests and documentation, runs in the pipeline, and is guarded by hooks and approvals | 14.1, 4.4, 13.5 | 0 | 0 | 11 | 3 | 1.5 | 15.5 | R1, R2, R4, R5 |
| 14.3 | Prove and document<br>`14.3-prove-and-document` | Evaluation of review quality against planted defects, security review, README and diagrams | 14.2, 9.3 | 0 | 0 | 4 | 1 | 0.5 | 5.5 | R6, R9 |
| | **Totals** | | | 1 | 0 | 18 | 4 | 2.5 | 25.5 | |

## Module 15 — Cloud platforms, compliance, enterprise leadership (28.5 h estimated)

Folder: `15-cloud-compliance-leadership`.

| ID | Topic (folder slug) | Outcome — can do without help | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 15.1 | Claude on Amazon Bedrock: access, identity, what differs from the direct API<br>`15.1-claude-on-bedrock` | Run your 2.2 agent through Bedrock and list what had to change | 13.6, 2.2 | 1.5 | 1 | 1.5 | 0.5 | 0.5 | 5 | P5 |
| 15.2 | Claude on Google Cloud Vertex AI<br>`15.2-claude-on-vertex-ai` | Run the same agent through Vertex AI and write a one-page comparison of the three routes | 15.1 | 1 | 1 | 1 | 0.5 | 0.5 | 4 | P5 |
| 15.3 | Compliance (meeting the rules that apply to your industry) and data handling in regulated industries: personal data, retention (how long data is kept), auditability, working with security and legal teams. **Extended:** named frameworks: NIST AI Risk Management Framework (with its Generative AI Profile) and the EU AI Act<br>`15.3-compliance-and-data-handling` | Write a data-handling review for Project 3 that a compliance reviewer could sign off or reject | 10.7, 12.2 | 2.5 | 0.5 | 2.5 | 0.5 | 0.5 | 6.5 | R10, P6 |
| 15.4 | Enterprise architecture for agentic systems: reference patterns, quality requirements (scale, availability, security), decision records<br>`15.4-enterprise-architecture` | Write a reference architecture for agents in a large company, with decision records, using evidence from your three projects | 14.3 | 2 | 0.5 | 2 | 0.5 | 0.5 | 5.5 | R9 |
| 15.5 | Technical leadership: documenting patterns, reviewing other people's agent designs, mentoring<br>`15.5-technical-leadership-and-mentoring` | Write a short "agentic patterns" guide from your projects, review a flawed design in writing, and teach one pattern to another person | 15.4 | 1 | 0.5 | 2 | 0.5 | 0.5 | 4.5 | R9 |
| | **Topic totals** | | | 8 | 3.5 | 9 | 2.5 | 2.5 | 25.5 | |

15.1 and 15.2 are fundamentals only, as `MASTER.md` asks. Cloud accounts may cost money (open point 5).

**Module lab 15 (3 h estimated)** — folder `module-lab`. For a made-up regulated company: run one agent by the three routes, write the data-handling review, and write the decision record that picks a route. Needs 15.1–15.5.

**Essential companions:** Anthropic Academy "Claude with Amazon Bedrock" (https://academy.claude.com/courses/claude-with-amazon-bedrock), and "Claude with Google Cloud's Vertex AI" (https://academy.claude.com/courses/claude-with-google-cloud-s-vertex-ai) if targeting Google Cloud; use only the API, tool-use and auth modules; needs a cloud account. NIST AI Risk Management Framework (https://www.nist.gov/itl/ai-risk-management-framework), for 15.3.

## Module 16 — Interview preparation and public proof (30.5 h estimated)

Folder: `16-interviews-and-public-proof`. Every topic in modules 1–15 already carries its own interview questions. This module pulls them together.

| ID | Topic (folder slug) | Outcome — can do without help | Pre | Learn | Lab | Solo | Debug | Doubts | Total | JD |
|---|---|---|---|---|---|---|---|---|---|---|
| 16.1 | Python coding interviews for agent roles: timed problems on loops, async code, parsing, retries and tool handling<br>`16.1-python-coding-interviews` | Solve a timed coding problem of the kind asked for agent roles, talking through your reasoning, and fix a broken agent loop under time pressure | 2.2, 1.4 | 1 | 1 | 3 | 1 | 0.5 | 6.5 | R1 |
| 16.2 | System design for agentic systems, with your interview notes pulled together<br>`16.2-agentic-system-design` | Design an agentic system on a whiteboard in 40 minutes and defend each trade-off | 15.4 | 2 | 1 | 3 | 0.5 | 0.5 | 7 | R1, R9 |
| 16.3 | Mock interviews, one question at a time: MCP, multi-agent, RAG, context engineering, evaluation, security, production debugging<br>`16.3-mock-interviews` | Pass a mock round for each of the four target roles in `MASTER.md`, answering from your own project decisions and scoring yourself against the rubric | 16.1, 16.2 | 1 | 0.5 | 5.5 | 0 | 1 | 8 | R9 |
| 16.4 | Public proof and technical presentation: publish one project or write-up, and present it<br>`16.4-public-proof` | One public repository or article that a reviewer can read and run, and a 10-minute presentation of it. You approve before anything is published | 14.3 | 0.5 | 0.5 | 4 | 0.5 | 0.5 | 6 | R9, P7 |
| | **Topic totals** | | | 4.5 | 3 | 15.5 | 2 | 2.5 | 27.5 | |

**Module lab 16 (3 h estimated)** — folder `module-lab`. One full mock interview loop in a single sitting: a coding round, a system design round and a project deep-dive, each scored against its rubric. Needs 16.1–16.3.

---

## What changed in this version (gap analysis applied, 2026-11-26)

Source: `curriculum/GAP_ANALYSIS.md`, approved by the learner in full. Previous version: 79 topics, 577.5 estimated hours. This version: 87 topics and 9 milestones, 635.5 estimated hours (+58).

**New topics (+38.5 h)**

| ID | Folder | Placement | Hours | Gap |
|---|---|---|---|---|
| 2.7 | `2.7-thinking-vision-citations` | after 2.6 | 5 | M1 |
| 2.8 | `2.8-server-and-built-in-tools` | after 2.7 | 5 | M2, L5 |
| 4.5 | `4.5-plugins` | after 4.4 | 4.5 | H3 |
| 5.8 | `5.8-advanced-mcp-protocol` | after 5.5, before 5.6 | 5.5 | H1 |
| 6.7 | `6.7-managed-agents-and-surfaces` (Emerging) | after 6.5, before 6.6 | 4.5 | M3 |
| 6.8 | `6.8-other-frameworks-and-a2a` | after 6.6 | 4.5 | M4 |
| 10.8 | `10.8-output-guardrails` | after 10.3 | 5 | H4 |
| 13.10 | `13.10-eval-gates-in-ci` | after 13.4 | 4.5 | H5 |

**Extended topics (+16.5 h):** 2.2 (+1.5), 3.1 (+0.5), 3.3 (+0.5), 3.5 (+1), 4.1 (+1), 5.3 (+0.5), 5.6 (+1.5), 5.7 (+1), 6.4 (+1), 8.1 (+1), 8.2 (+1), 8.7 (+1), 9.4 (+1), 9.5 (+1), 10.1 (+1.5), 10.3 (+0.5), 15.3 (+1). Also a no-hours note in 6.2 (skills loading in an SDK agent).

**Extended module labs (+3 h):** Lab 2 (+0.5), Lab 4 (+0.5), Lab 5 (+1), Lab 10 (+0.5), Lab 13 (+0.5).

**Build order:** 9.1, 9.2, 8.1 and 10.1 are now built after module 6 and before Project 1. Project 1 now finishes at about 320.5 cumulative hours instead of 254.5: 26.5 h from the moved topics and 39.5 h from new and extended content in modules 2–6.

**Prerequisites:** 5.6 now also needs 5.8. 7.1 now also needs 9.2, 8.1 and 10.1, so the early topics are enforced. No other prerequisite changed. (The gap analysis's low-priority option to drop 6.1 from 6.4's prerequisites was not applied.)

**Essential companions** added under each module, from gap analysis section 7.

**Coverage tables and calendar views** updated below. At the 60-day pace, Project 1 now finishes on about day 31, so the 30-day goal in `MASTER.md` is no longer met even at that pace (open point 1).

| Module | Before | Now | Change |
|---|---|---|---|
| 2 Claude API | 37 | 49 | +12 |
| 3 Claude Code | 27.5 | 29.5 | +2 |
| 4 Extending Claude Code | 27 | 33 | +6 |
| 5 MCP | 44 | 53.5 | +9.5 |
| 6 Agent SDK | 47.5 | 57.5 | +10 |
| 8 Context, memory, RAG | 53 | 56 | +3 |
| 9 Evaluation | 36.5 | 38.5 | +2 |
| 10 Guardrails | 43 | 50.5 | +7.5 |
| 13 CI/CD | 56 | 61 | +5 |
| 15 Cloud, compliance | 27.5 | 28.5 | +1 |
| **Total** | **577.5** | **635.5** | **+58** |

## What changed from the first proposal (history)

First proposal: 15 modules, 50 topics and 9 milestones, 314 estimated hours. Second proposal: 16 modules, 79 topics and 9 milestones, 577.5 estimated hours. The difference was 263.5 hours.

**Rule changes**

1. **From scratch.** Every "Shortened because…" line is gone. Topics that had been cut for your background are back at full depth, and topics that had assumed knowledge are now taught.
2. **Foundations module added** as module 1. Every later module number moved up by one.
3. **Practice ladder.** Three hour columns became five, and every teaching module gained a module lab.
4. **`curriculum/TOPICS.md` added** as the content team's build list. Every topic now has a fixed folder name.

**Where the hours went**

| Module | First proposal | Second proposal | Change | Main reason |
|---|---|---|---|---|
| Foundations | — | 44.5 | +44.5 | New module |
| Claude API | 23 | 37 | +14 | Structured output and error handling split into two topics; module lab |
| Claude Code | 14.5 | 27.5 | +13 | New basics topic; internals no longer shortened; module lab |
| Extending Claude Code | 19.5 | 27 | +7.5 | Skills and commands no longer shortened; module lab |
| MCP | 26 | 44 | +18 | New "using servers" topic; remote and security split; module lab |
| Agent SDK and architecture | 31.5 | 47.5 | +16 | New patterns topic; module lab |
| Project 1 | 22.5 | 27 | +4.5 | Fixing and hardening time now counted |
| Context, memory, RAG | 29 | 53 | +24 | Embeddings, vector databases, RAG evaluation and reranking each a full topic; module lab |
| Evaluation and observability | 18 | 36.5 | +18.5 | Evaluation fundamentals and graders now taught from zero; module lab |
| Guardrails and security | 20 | 43 | +23 | New secure-coding topic; Docker basics moved here; approvals and audit logs split; module lab |
| Cost, performance, reliability | 8.5 | 23.5 | +15 | Model selection split out; new accuracy and reliability topic; module lab |
| Project 3 | 23 | 27.5 | +4.5 | Fixing and hardening time now counted |
| CI/CD and deployment | 23.5 | 56 | +32.5 | Git, pipeline basics and cloud basics added; CI and monitoring topics split; module lab |
| Project 2 | 21 | 25.5 | +4.5 | Fixing and hardening time now counted |
| Cloud, compliance, leadership | 15 | 27.5 | +12.5 | Architecture and leadership split; module lab |
| Interviews and public proof | 19 | 30.5 | +11.5 | New Python coding topic; presentation added; module lab |
| **Total** | **314** | **577.5** | **+263.5** | |

**Old topic ID → new topic ID**

| Old | New | Old | New | Old | New |
|---|---|---|---|---|---|
| — | 1.1–1.9 (new) | 5.1 | 6.1 | 10.1 | 11.1, 11.2 |
| 1.1 | 2.1 | 5.2 | 6.2 | 10.2 | 11.3 |
| **1.2** | **2.2** (still one topic) | 5.3 | 6.3 | — | 11.4 (new) |
| 1.3 | 2.3, 2.4 | — | 6.4 (new) | 11.1–11.3 | 12.1–12.3 |
| 1.4 | 2.5 | 5.4 | 6.5 | — | 13.1, 13.2 (new) |
| 1.5 | 2.6 | 5.5 | 6.6 | 12.1 | 10.4, 13.3 |
| — | 3.1 (new) | 6.1–6.3 | 7.1–7.3 | 12.2 | 13.4, 13.5 |
| 2.1 | 3.2 | 7.1 | 8.1 | — | 13.6 (new) |
| 2.2 | 3.3 | 7.2 | 8.2 | 12.3 | 13.7 |
| 2.3 | 3.4 | 7.3 | 8.3, 8.4 | 12.4 | 13.8, 13.9 |
| 2.4 | 3.5 | 7.4 | 8.5, 8.7 | 13.1–13.3 | 14.1–14.3 |
| 3.1–3.4 | 4.1–4.4 | 7.5 | 8.6, 8.8 | 14.1 | 15.1 |
| 4.1 | 5.1 | 8.1 | 9.1, 9.2, 9.3 | 14.2 | 15.2 |
| — | 5.2 (new) | 8.2 | 9.4 | 14.3 | 15.3 |
| 4.2 | 5.3 | 8.3 | 9.5 | 14.4 | 15.4, 15.5 |
| 4.3 | 5.4 | 9.1 | 10.1 | — | 16.1 (new) |
| 4.4 | 5.5 | — | 10.2 (new) | 15.1 | 16.2 |
| 4.5 | 5.6, 5.7 | 9.2 | 10.3 | 15.2 | 16.3 |
| | | 9.3 | 10.5 | 15.3 | 16.4 |
| | | 9.4 | 10.6, 10.7 | | |

Note: "4.5" in the old-ID column above is an ID from the first proposal. It is unrelated to the current 4.5 (Plugins).

**Kept from the first proposal:** Claude API before Claude Code; architecture choice before multi-agent technique; project order by dependency (1, then 3, then 2); both coverage tables; both calendar views; the open points.

**Other changes to note**

- Docker basics moved from the deployment module to module 10, because sandboxing needs containers.
- Two topics go beyond the foundations list in the Architect's rules: 1.1 (Python working environment) and 13.1 (Git and pull requests). A from-scratch candidate needs both. See open point 3.
- The comparison with `TEAM_BLUEPRINT.md` section 7 (about 280 hours) is dropped. That estimate assumed gap-based shortening, so it is no longer a like-for-like baseline.

## Coverage — every JD line

| JD ID | Line (short) | Topics |
|---|---|---|
| R1 | Agents and multi-agent workflows with Claude Code, Agent SDK, API | 2.1–2.5, 2.7, 3.1, 3.2, 4.3, 6.1–6.8, 7.1, 7.2, 12.2, 14.1, 14.2, 16.1, 16.2. Supported by 1.1, 1.2, 1.4, 1.5, 1.7 |
| R2 | Tools, subagents, skills, slash commands, hooks, MCP servers | 2.2, 2.8, 4.1–4.5, 5.1–5.8, 6.2, 6.6, 7.2, 14.2. Supported by 1.2, 1.3, 1.5 |
| R3 | CLAUDE.md, prompts, system instructions | 1.9, 2.1, 3.3, 4.1, 4.3, 8.1 |
| R4 | Claude Code in CI/CD | 3.5, 10.4, 13.1–13.7, 13.10, 14.1, 14.2 |
| R5 | Guardrails: permissions, sandboxing, approvals, audit logs, least privilege | 3.4, 4.4, 5.6, 5.7, 6.1, 10.1–10.3, 10.5–10.8, 12.1, 12.2, 13.4, 14.2. Supported by 1.6 |
| R6 | Evaluation harnesses; iterate on results | 7.3, 8.6, 8.8, 9.1–9.4, 11.1, 11.4, 12.3, 13.10, 14.3 |
| R7 | Token, context, caching, model selection | 2.6, 2.7, 2.8, 8.1, 11.1–11.3, 12.3. Supported by 1.8 |
| R8 | Production monitoring and debugging | 2.4, 9.4, 9.5, 11.4, 12.3, 13.7–13.10 |
| R9 | Document patterns, mentor engineers | 4.5, 6.5, 6.7, 6.8, 7.1, 7.3, 12.1, 12.3, 14.1, 14.3, 15.4, 15.5, 16.2–16.4 |
| R10 | Work with security, legal, compliance | 10.1, 10.7, 10.8, 15.3 |
| P1 | Build or deploy MCP servers | 5.1–5.4, 5.6–5.8, 7.2, 13.3, 13.7 |
| P2 | Evaluation frameworks, observability, tracing | 9.1–9.5, 13.8 |
| P3 | RAG, vector databases, context engineering | 2.7, 8.1–8.8, 12.1, 12.2 |
| P4 | Application security, secure coding, sandboxing | 5.7, 10.1–10.5, 10.8. Supported by 1.6 |
| P5 | Bedrock or Vertex AI | 13.6, 15.1, 15.2 |
| P6 | Regulated-industry experience | 10.7, 15.3 — **partial**, see below |
| P7 | Open-source or published work | 16.4 — **partial**, see below |

**Lines that study cannot fully cover**

- **P6** asks for work experience in a regulated industry. The roadmap teaches the requirements and applies them to Project 3. It cannot create the experience. In an interview, say exactly that.
- **P7** is met by one public output in 16.4. That is a start, not a history of contributions.

No JD line is unmapped.

## Coverage — every MASTER.md target competency

| # | MASTER.md competency | Topics |
|---|---|---|
| 1 | Claude Code, Claude API, Claude Agent SDK | Modules 2, 3 and 6 (including 2.7, 2.8, 6.7), on the base of module 1 |
| 2 | Single-agent and multi-agent architecture | 6.1, 6.4, 6.5, 6.6, 6.7, 6.8 |
| 3 | Custom tools, skills, subagents, slash commands, hooks | 2.2, 2.8, 4.1–4.5, 6.2 |
| 4 | MCP clients, servers, tools, resources, prompts, integrations | 5.1–5.8 |
| 5 | CLAUDE.md and system instruction design | 1.9, 2.1, 3.3 |
| 6 | Context engineering, memory, state management, RAG | 6.3, 8.1, 8.2, 8.5–8.8 |
| 7 | Vector databases, embeddings, retrieval, reranking | 8.3, 8.4, 8.5, 8.7 |
| 8 | Agent evaluation, trajectory analysis, observability | 9.1–9.5, 13.10 |
| 9 | Accuracy, reliability, latency, token and cost optimisation | 2.6, 2.7, 9.3, 11.1–11.4 |
| 10 | Security, sandboxing, permissions, human approval, audit logging | 3.4, 10.1–10.8 |
| 11 | CI/CD, Docker, deployment, production monitoring | 10.4, 13.1–13.10 |
| 12 | Amazon Bedrock and Vertex AI fundamentals | 13.6, 15.1, 15.2 |
| 13 | Enterprise architecture, compliance, technical leadership | 15.3, 15.4, 15.5 |
| — | Three projects | Modules 7, 12, 14 |
| — | Interview preparation | Interview questions in every topic, plus 6.8, 16.1–16.3 |
| — | Engineering standards (error handling, retries, state, logging, tracing, cost controls, tests, diagrams, README, presentations) | 2.4, 6.3, 9.5, 11.1–11.3, 13.10, 1.1, the three "prove and document" milestones, 16.4 |

Not in this roadmap because they are separate deliverables in `MASTER.md` ("How to begin"): the list of 15 enterprise use cases (`USE_CASE_CATALOGUE.md`) and the repository structure. The project design steps (7.1, 12.1, 14.1) expect the use-case list to exist.

## Calendar views — the same 635.5 estimated hours, two ways

These are arithmetic on the estimates above, not predictions. Days are study days counted from the first lesson. Rows follow build order, so the four early topics have their own row and modules 8, 9 and 10 show only their remaining hours.

| Step | Block | Hours | Running total | **View A: 60 days** — finishes on day | **View B: 2 hours a day** — finishes on day (week) |
|---|---|---|---|---|---|
| 1 | Module 1 Foundations | 44.5 | 44.5 | 5 | 23 (wk 4) |
| 2 | Module 2 Claude API and the agent loop | 49 | 93.5 | 9 | 47 (wk 7) |
| 3 | Module 3 Claude Code in depth | 29.5 | 123 | 12 | 62 (wk 9) |
| 4 | Module 4 Extending Claude Code | 33 | 156 | 15 | 78 (wk 12) |
| 5 | Module 5 MCP | 53.5 | 209.5 | 20 | 105 (wk 15) |
| 6 | Module 6 Agent SDK and architecture | 57.5 | 267 | 26 | 134 (wk 20) |
| 7 | Early topics 9.1, 9.2, 8.1, 10.1 | 26.5 | 293.5 | 28 | 147 (wk 21) |
| 8 | **Project 1** | 27 | 320.5 | **31** | **161 (wk 23)** |
| 9 | Module 8 (rest) Context, memory, RAG | 47.5 | 368 | 35 | 184 (wk 27) |
| 10 | Module 9 (rest) Evaluation and observability | 27.5 | 395.5 | 38 | 198 (wk 29) |
| 11 | Module 10 (rest) Guardrails and security | 43.5 | 439 | 42 | 220 (wk 32) |
| 12 | Module 11 Cost, performance, reliability | 23.5 | 462.5 | 44 | 232 (wk 34) |
| 13 | **Project 3** | 27.5 | 490 | 47 | 245 (wk 35) |
| 14 | Module 13 CI/CD and deployment | 61 | 551 | 53 | 276 (wk 40) |
| 15 | **Project 2** | 25.5 | 576.5 | 55 | 289 (wk 42) |
| 16 | Module 15 Cloud, compliance, leadership | 28.5 | 605 | 58 | 303 (wk 44) |
| 17 | Module 16 Interviews and public proof | 30.5 | 635.5 | 60 | 318 (wk 46) |

**View A — the pace needed for 60 days.** 635.5 ÷ 60 = about 10.6 hours every day, with no days off (about 74 hours a week). Project 1 would be working by about day 31, so the 30-day goal in `MASTER.md` is missed by about a day even at this pace. One missed day costs more than 10 hours to recover. This is far more than a full-time job and leaves no room for rest; treat it as arithmetic, not as a recommendation.

**View B — the duration at 2 hours a day.** 635.5 ÷ 2 = about 318 study days, which is about 45 weeks, or about ten and a half months if you study every day. Project 1 is working at about day 161 (week 23). The 30-day goal in `MASTER.md` is **not** met at this pace.

**In between, for reference:** 3 hours a day is about 212 days (31 weeks); 4 hours a day is about 159 days (23 weeks); 6 hours a day is about 106 days (16 weeks).

## Open points for your decision

1. **Pace against `MASTER.md`.** `MASTER.md` says 60 days and a working implementation in the first 30. Written from scratch at full depth, with the gap analysis applied, that needs about 10.6 hours every day, and Project 1 still lands on about day 31. The two instructions pull against each other. Choose one: keep 60 days at that pace and accept Project 1 slightly after day 30; keep full depth and accept a longer calendar; or name the `MASTER.md` items to cut. This roadmap cuts none.
2. **Entry assumption.** The roadmap assumes basic Python (variables, functions, classes). If "from scratch" should also mean no Python at all, a Python basics module must go before module 1. It is not estimated here.
3. **Two added foundation topics.** 1.1 (Python working environment) and 13.1 (Git and pull requests) are not in the foundations list I was given. I added them because later topics cannot be done without them. Say so if you want either removed. Note that `DECISIONS.md` decision 6 (no Git in this workspace) was to be revisited when CI/CD lessons start; 13.1 is that point.
4. **Project order.** Project 3 is built before Project 2. Say so if you want the `MASTER.md` numbering followed as the build order instead; module 13 would then move before module 8, and Docker basics (10.4) would move with it.
5. **Money.** Model calls cost a small amount from module 1 onward. New topics 2.7, 2.8, 6.7, 10.8 and 13.10 call paid services more heavily (thinking tokens, server-side tools, hosted agents, judge calls, eval runs in CI). Cloud accounts (13.6, 13.7, 15.1, 15.2) may cost more. Nothing is set up or paid for without your approval.
6. **Module labs that build on each other.** Module labs 9, 10, 11 and 13 reuse the agent from module lab 6, and module lab 13 also reuses the server from module lab 5. 4.5 packages the Lab 4 kit, and 6.7 and 10.8 reuse the Lab 6 agent. This saves hours, but skipping lab 5 or lab 6 blocks the later ones.
