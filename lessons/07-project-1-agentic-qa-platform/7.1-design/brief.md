Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# 7.1 Design

Outcome (from `curriculum/TOPICS.md`): business problem, architecture and sequence diagrams, agents, tools, MCP integrations, context flow, memory, security, evaluation metrics and pass criteria, and a decision record for why each agent exists.

Prerequisites: 6.5, 6.6, 9.2, 8.1, 10.1. JD: R1, R9. Source key is in the project `README.md`.

This milestone is writing and drawing. There is no required code. It costs nothing unless you choose to test an idea with a model call.

## What you deliver

One file, `docs/design.md`, in your own project folder. Use these sections.

1. **Problem and scope.** The Brightfield problem in your own words. Who uses the platform, how often it runs, what a wrong answer costs. List what is out of scope.
2. **Architecture diagram.** One picture (Mermaid is fine) showing the mock systems, the MCP server, the agents, the files and the human reviewer.
3. **Two sequence diagrams.** One for "triage one failing test". One for "turn a new ticket into test cases" (or another flow you choose, but it must be a second, different flow).
4. **Agent table.** For each LLM-driven role: name, job, model, tools it may call, what it returns.
5. **Tool table.** For each tool: name, which agent may call it, what it reads, what it changes, read-only or not, and the size limit of its result.
6. **MCP integration.** Which tools live in the MCP server and which stay inside the agent program, with a reason for each.
7. **Context flow.** For each agent: what goes into its context, what is loaded only when needed, how tool results are trimmed, and its token budget. Follow 8.1.
8. **Memory.** What persists between runs (for example a notes file), who writes it, who reads it, and what must never be stored.
9. **Security.** A threat model in the 10.1 template: assets, entry points, attacker and goal, trust boundaries, existing controls, threat table with OWASP IDs and trifecta legs. Plan one attack to demonstrate in 7.3.
10. **Evaluation.** The four measures (accuracy, reliability, latency, cost), the task set plan, the pass criteria written as checkable lines, which grader type checks each line, and the number of repeats.
11. **Decision records.** One per agent role, in the 6.5 layout. Also one for the MCP server (why a server and not tools in your own loop).
12. **Limits.** Spending cap, turn limits, tool-result size limits, timeouts.

Also create `docs/design-answers.md` and answer the questions in `../design-review.md` in writing.

## Requirements

- At least two LLM-driven roles in the design, each defended by its own decision record. One record may honestly end with "this is a fixed workflow step, not an agent". If so, that role does not count. Replace it with another one that needs an LLM.
- Whether roles run as a lead with workers, as separate single agents, or as a fixed workflow is your decision. State the rung (single call, fixed workflow, single agent, multi-agent) and why.
- At least three tools in the MCP server. At least one must be an "automation" tool that runs something (for example runs the mock test suite).
- Every decision record has: Title, Status (use "proposed"), Context (facts only), Decision ("We will..."), Consequences (positive, negative, neutral), rejected alternatives, cost relative to the simpler option, and a reopen trigger.
- Context sections must be checkable facts, not opinions (6.5, common mistake 5).
- Status stays "proposed" until 7.3 gives measured evidence.
- Pass criteria must be checkable. "Good report" is not a criterion. "The report names the ticket ID and one of four cause labels" is.
- All data is synthetic. No real systems, no real secrets.

## Constraints

- Plain Python, the Claude Agent SDK and the `mcp` Python SDK only. Stay inside what 5.3, 6.5, 6.6, 8.1, 9.2 and 10.1 teach.
- Do not quote the 4x and 15x token figures as a forecast for your system. They come from one Anthropic research system (6.5). Use them as an order-of-magnitude warning and plan to measure your own.
- No dollar figures in the design unless you measured them. If a number is a guess, write "guess".

## Hints (not answers)

- Run the 6.5 decision procedure on each role. Start at rung 1. Move up only when you can name a measured or clear failure of the rung below.
- Count LLM steps, not code steps. Code that checks or saves is not an LLM step (6.5, section 3.3).
- Ask of each possible split: can you write the steps down before you see the input? Are the parts independent? Does the value justify the extra tokens?
- Look at the nightly flow. Which steps are the same every time? Which depend on what the agent finds?
- Walk the lethal trifecta on your own design (10.1): which tool reads private data, which reads untrusted content, which can send data out. Failing test logs and ticket text are written by people and tools you may not control. Treat them as untrusted.
- Prefer many small read-only tools and very few write tools. For each write tool, say who may call it.
- Plan for a mock "send" or "write" tool that only writes a local file, as in 10.1.
- For the MCP server, plan the two layers of checking from 5.3: schema rules (`Literal`, `ge`/`le`) and business rules (does the ticket exist).
- For a worker, plan the brief going down (objective, output format, tools and sources, boundaries) and the report coming up (a fixed JSON shape with a `status` field), as in 6.6.
- Plan how each agent gets only an identifier first and loads detail on demand (8.1, just-in-time retrieval).
- Plan how you will tell "fails because the platform is wrong" from "fails because the test task is badly written". Your pass criteria must be good enough to tell.

## How to check you are done

Work through this list. Every answer must be yes.

1. Can a stranger read section 1 and say what the platform does and for whom?
2. Does each sequence diagram show a tool call going to the MCP server and a result coming back, and where a human steps in?
3. Does every agent in the agent table have its own decision record, and does every record list a rejected simpler option?
4. Does every tool in the tool table have a result size limit and a named caller?
5. Is every pass criterion something a script or a labelled human check could decide?
6. Does the threat model name at least three threats, each with an OWASP LLM ID and, where one fits, an ASI ID (or "no match")?
7. Do you name the one attack you will run in 7.3, with its payload placement and its canary check?
8. Does the design say what happens when one agent fails, and what the platform returns then?
9. Did you answer every question in `design-review.md` in writing, with no "it depends" left unexplained?
10. Is your `rubric.md` self-grade free of missing must-haves?

## Cost warning

Writing costs nothing. If you try an idea with a model call, keep it small, use `claude-haiku-5-5`, and set `max_budget_usd`. A suggested total for this milestone is under $1. This is the content team's suggestion.
