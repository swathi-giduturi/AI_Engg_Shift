Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Project 3: Enterprise Knowledge Agent

You build this project. This folder gives you the brief and the marking guide. It gives you no full solution.

Your code goes in your own project folder, for example `projects/enterprise-knowledge-agent/`. Do not put it in `lessons/`.

## Business problem

A made-up company, Harbor & Pine Ltd, keeps its policies in many documents. Staff ask the same questions again and again. They ask "How many days of leave do I get?" or "Can I claim a taxi?"

Today there are two bad choices:

- One shared search that shows every document to everyone. A junior engineer can find the salary bands.
- A locked-down folder where nobody can find anything.

The company wants an agent that:

- answers staff questions, with citations to the document chunks it used;
- shows each person only the documents that person is allowed to see;
- remembers a person's stable preferences between sessions, and lets them correct it;
- can be followed from request to cause when a run fails;
- keeps a record of what was accessed, with no secrets or personal data in it;
- reports what each question costs.

All data is synthetic. You write it yourself. No real company data, ever.

## Scope

In scope:

- A synthetic document set with at least four access groups.
- Retrieval over it, and an agent that decides when to search (topic 8.8).
- Per-user document permissions, enforced in your code, not by a prompt.
- Memory per user that survives a restart (topic 8.2).
- Tracing of a run (topic 9.5).
- An audit log (topic 10.7).
- An evaluation you ran, and a cost report (topic 11.1).

Out of scope:

- Real single sign-on. The user identity is a name you pass in.
- A web page or chat interface. A command line is enough.
- Deployment, containers, CI and cloud accounts (module 13 and later).
- A human approval gate (topic 10.6). The agent only reads. You may add one if you want. It is not required.
- Agents that write or change documents.

## What it proves for the job description

IDs are in `curriculum/JD.md`. The rows 12.1 to 12.3 in `curriculum/TOPICS.md` claim these.

| JD ID | Line (short) | Where this project shows it |
|---|---|---|
| P3 | RAG, vector databases, context engineering | 12.1 context flow and memory design. 12.2 retrieval, search tool, memory. 12.3 measured retrieval and groundedness. |
| R5 | Guardrails: permissions, audit logging, least privilege | 12.1 access model. 12.2 per-user document permissions and tool limits. 12.3 audit log. |
| R1 | Agents built with the Claude Agent SDK | 12.2 working agent. |
| R6 | Evaluation harnesses for accuracy, reliability, latency, cost | 12.3 evaluation results you ran. |
| R7 | Token, context and cost optimisation | 12.1 context and cost plan. 12.3 cost report. |
| R8 | Monitor agents, debug failures | 12.2 tracing. 12.3 a failed run followed from request to cause. |
| R9 | Document patterns | 12.1 decision records. 12.3 README and diagrams. |

The project also touches P2 (tracing), P4 (secure coding) and R10 (data handling). It does not claim them. Other topics do.

## Prerequisites

Finish these topics first. If your earlier work is not usable, each milestone brief has a fallback starter.

| Topic | Path to its lesson | What you reuse |
|---|---|---|
| 8.8 Agent-driven retrieval | `lessons/08-context-memory-rag/8.8-agentic-retrieval/lesson.md` | The `retrieve` function shape, the `search_docs` tool, the caps, the `ResultMessage` numbers, the pipeline against agent comparison. |
| 10.3 Least-privilege permissions | `lessons/10-guardrails-and-security/10.3-least-privilege-permissions/lesson.md` | The access table, `dontAsk`, `disallowed_tools`, the canary test, complete mediation. |
| 9.5 Observability and tracing | `lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lesson.md` | The telemetry switches, the local collector, your own parent span, following a failed run. |
| 8.2 Agent memory | `lessons/08-context-memory-rag/8.2-agent-memory/lesson.md` | The memory handler duties, the three layers, what must never be stored. |
| 11.1 Measuring cost and latency | `lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md` | The cost function, the step row, the roll-up, median and p95. |
| 10.7 Audit logging | `lessons/10-guardrails-and-security/10.7-audit-logging/lesson.md` | The record writer, what stays out, fail closed, the hash chain. |

Each lesson has a `resources.md` next to it. That file lists the official docs. Check it when a step fails.

## Time

The source files give no hours for a project. These are the content team's estimates:

| Milestone | Estimate |
|---|---|
| 12.1 Design | about 3 hours |
| 12.2 Build | about 10 hours |
| 12.3 Prove and document | about 5 hours |

## Cost and accounts

Read this before you start.

- Running the agent calls a model. You need an Anthropic API account and an API key. It costs money. Source: `lessons/08-context-memory-rag/8.8-agentic-retrieval/lesson.md`, cost note.
- An agent makes several model calls per question. Repeated runs multiply the cost. Source: the same lesson, section 3.5 and section 7.
- Put the key in the environment variable `ANTHROPIC_API_KEY`. Never write it in a file, a log, a test or the README.
- 12.1 costs nothing, except the small re-run of your 8.8 comparison if you need numbers.
- Our suggested spending limit for all of 12.2 and 12.3 together is 10 US dollars. We chose this limit. It is not a price estimate. The source files give no price for this project.
- Before any batch, work out the worst case: number of runs times your per-run cap. Lower the cap or the number of runs until the worst case is under your limit.
- Keep a running total in your own code from `total_cost_usd`. Stop the script when it passes your limit. That number is a client-side estimate, so leave headroom. Source: `lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md`, section 3.7.
- Local route, no cost: the permission tests on your retrieval function, the memory handler tests, the audit log tests, the hash chain check and the cost function tests all run with no model call.
- Tracing needs a place to send data. The no-account route is a local OpenTelemetry Collector in Docker (see the 9.5 lesson, section 2). A hosted backend such as Langfuse may need an account. You do not need one for this project. Pricing was not checked in the 9.5 lesson.

## The milestones

| Folder | What you do | Marked by |
|---|---|---|
| `12.1-design/` | Write the design. No code. | `12.1-design/rubric.md` |
| `12.2-build/` | Build the working agent. | `12.2-build/rubric.md` |
| `12.3-prove-and-document/` | Run the evaluation, cost report and audit log. Write the README. | `12.3-prove-and-document/rubric.md` |

Each folder has `brief.md` and `rubric.md`. Read the brief first. Mark yourself with the rubric at the end.

`design-review.md` in this folder lists the questions a senior engineer would ask. Answer them in writing after 12.1 and again after 12.3.

## Rules for the whole project

- Every number in your README comes from a run you did. Keep the file that holds it.
- Copying a number from a lesson is not a result. The 8.8 lesson says this directly about the "4x tokens" figure.
- Decide before you measure. Write your pass criteria in 12.1.
- Permission checks live in code. A line in a prompt is not a control. Source: 10.3 lesson, section 3.3.
- Secrets only come from environment variables. Use clearly fake secrets (for example `FAKE-TOKEN-0000`) in tests.
- Keep a short decision log as you go. A decision with no reason is a gap.
- Do not use more agents than you can justify. A single agent with a search tool is a valid design. MASTER.md says not to use multi-agent where something simpler is better.

## Sources

All facts in this project come from these files:

- `lessons/08-context-memory-rag/8.8-agentic-retrieval/lesson.md` and `resources.md`
- `lessons/10-guardrails-and-security/10.3-least-privilege-permissions/lesson.md` and `resources.md`
- `lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lesson.md` and `resources.md`
- `lessons/08-context-memory-rag/8.2-agent-memory/lesson.md` and `resources.md`
- `lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md` and `resources.md`
- `lessons/10-guardrails-and-security/10.7-audit-logging/lesson.md` and `resources.md`
- `curriculum/TOPICS.md`, `curriculum/JD.md`, `MASTER.md`

Those lessons' own prerequisites (8.7, 8.6, 8.5, 6.2, 9.3, 2.6 and others) are assumed. This project does not re-teach them.
