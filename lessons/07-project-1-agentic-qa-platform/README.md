Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Project 1: Agentic QA Engineering Platform

This is a project, not a lesson. You build it. Nothing here is a full solution. Each milestone folder has a `brief.md` (what to deliver) and a `rubric.md` (how to grade yourself).

Source key. Every fact in this project comes from these files in this workspace.

- 5.3 = `lessons/05-mcp/5.3-build-mcp-server/lesson.md` and `resources.md`
- 6.5 = `lessons/06-agent-sdk/6.5-choosing-architecture/lesson.md` and `resources.md`
- 6.6 = `lessons/06-agent-sdk/6.6-multi-agent-orchestration/lesson.md` and `resources.md`
- 6.2 = `lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/resources.md` (reached through 6.6 and 10.1; used for the stdio config shape, hooks and tool names)
- 9.2 = `lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/lesson.md` and `resources.md`
- 8.1 = `lessons/08-context-memory-rag/8.1-context-engineering/lesson.md` and `resources.md`
- 10.1 = `lessons/10-guardrails-and-security/10.1-agent-threat-model/lesson.md` and `resources.md`
- Row text for 7.1 to 7.3 is in `curriculum/TOPICS.md`. JD lines are in `curriculum/JD.md`.

## 1. The business problem (made up)

Brightfield Logistics is a fictional company. A small QA team owns an internal "orders service". A nightly test run produces a pile of failures. Every morning, engineers do the same slow work by hand:

- read each failing test log,
- decide whether it is a real bug, a flaky test, an environment problem or a bad test,
- find the matching ticket, or write a new defect report,
- turn newly written tickets into test cases.

The team wants a platform that does the first pass, so people review instead of dig.

Everything is synthetic. You will build a mock orders service with planted bugs, a mock ticket system and a folder of fake test results. No real system is touched.

## 2. Scope

In scope:

- A mock system under test, a mock ticket API and synthetic nightly test results (all plain Python and text files, all yours).
- At least one MCP server that you write, with automation tools (5.3).
- The agents your own design needs (see rule below).
- A task set with pass criteria, graders, repeated runs (9.2).
- A threat model and one demonstrated attack (10.1).
- Automated tests, a README and a short demo.

Out of scope: real CI systems, real ticket tools, a web UI, remote MCP servers, authentication, deployment, vector search. If you want them later, they belong to later topics.

The design rule from `MASTER.md`: do not use multi-agent when a simpler deterministic workflow or single agent is better. So you must defend each agent in a decision record (6.5). Some steps in this platform will be plain code. That is a good result, not a failure.

## 3. What it proves for the JD

Main lines, taken from the milestone rows in `curriculum/TOPICS.md`:

| JD ID | Line (short) | Where you prove it |
|---|---|---|
| R1 | Design and develop agents and multi-agent workflows | 7.1 design, 7.2 agents |
| R2 | Build custom tools and MCP servers that connect agents to internal systems | 7.2 MCP server and tools |
| P1 | Experience building MCP servers | 7.2 MCP server |
| R6 | Evaluation harnesses for accuracy, reliability, latency, cost | 7.3 task set, graders, repeated runs |
| R9 | Document patterns | 7.1 decision records, 7.3 README |

Also touched, but not the main goal of this project: R3 (system prompts and contracts), R5 and P4 (least privilege, one attack), R7 (context and cost control), P2 (a first evaluation). Say "touched" in interviews, not "proven".

## 4. Prerequisites

You need the topics in the 7.1 and 7.2 rows: 6.5, 6.6, 9.2, 8.1, 10.1 (for 7.1) and 5.3 (for 7.2). Through them you also need 6.1, 6.2, 2.3, 2.6, 5.7 and everything under them.

Fallback starters. Use one only if your own earlier work is missing or broken. Say which one you used in your README.

| You need | Your earlier work | Fallback starter |
|---|---|---|
| An MCP server | 5.3 ticket server | Copy `ticket_api.py` and `server.py` from section 5 of the 5.3 lesson. It is a complete two-tool server (`get_ticket`, `search_tickets`) over in-memory data. |
| Lead and workers | 6.6 | Reference code A in 6.6 `resources.md`: two read-only workers (`Read`, `Grep`, `Glob`) over a small folder of text files, plus the `check_report` idea in section 5 Part 3 of the 6.6 lesson. |
| Decision record | 6.5 | The five-section layout in section 3.6 of the 6.5 lesson, plus rejected alternatives, relative cost and a reopen trigger. |
| Graders | 9.2 | The refund example in section 5 of the 9.2 lesson, or a 20-item set of short support replies labelled pass or fail against a 3-line rubric. |
| A context-heavy agent | 8.1 | A deterministic agent whose tool returns a very large log file, with a low `max_turns` (8.1 `resources.md`, section 7). |
| An attack target | 10.1 | Part 3a of section 5 in the 10.1 lesson: a file-read tool, a fake secret file and a mock send tool that only appends to `outbox.txt`. |

## 5. Money, accounts and secrets

- You need a Claude API key. Put it in the environment, never in a file: `export ANTHROPIC_API_KEY=...` in the shell that runs your code. The SDK does not load `.env` files (6.6 and 10.1 resources). Never paste a key into code, notes, logs or the README.
- The MCP server, mock services, tests and graders' code cost nothing. No cloud account is needed anywhere in this project.
- Agent runs, judge calls and evaluation runs call a model and cost money. Prices per million tokens (input/output): Haiku 5.5 from $0.10/$0.50, Sonnet 5.5 $2/$10 (9.2 `resources.md`, section 2). Model IDs: `claude-haiku-5-5`, `claude-sonnet-5-5`.
- Suggested spending limit for the whole project: $10. This is the content team's suggestion, not a price fact. Use `max_budget_usd` on every agent run (6.5, 6.6). Measure one real run with `total_cost_usd`, then multiply before you start a big evaluation. Check your account's billing page for any account-level limit; these lessons do not cover how.
- Local route with no model calls: build and test the mock services, MCP server (Inspector CLI), tools, contract checks and graders' code first. Use a scripted stand-in for the agent (a plain script that calls the tools in order) to test your wiring. Only then spend money.

## 6. Time

These are the content team's estimates, not approved hours. `ROADMAP.md` holds the approved plan, so check it.

- 7.1 Design: about 4 hours. Mostly writing and diagrams.
- 7.2 Build: about 10 to 12 hours.
- 7.3 Prove and document: about 6 hours.

## 7. How to work

1. Make your project folder outside `lessons/`, for example `~/agentic-qa-platform/`. Keep course files and your work apart.
2. Do the milestones in order. Do not start 7.2 until the 7.1 rubric is clean.
3. Read each `brief.md`, build, then grade yourself with the `rubric.md`. Write your gaps down.
4. Read `design-review.md` at the end of 7.1 and answer in writing. Answer it again after 7.3, using your measured numbers.
5. Never write a result you did not measure. If a run did not happen, write "not run".

## 8. Files here

- `7.1-design/` brief and rubric
- `7.2-build/` brief and rubric
- `7.3-prove-and-document/` brief and rubric
- `design-review.md` questions a senior engineer would ask
