Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# 7.1 Design: rubric

Grade your own `docs/design.md`. Mark each item yes, partly or no. Write one line of evidence for every "yes".

## Must-have

- [ ] Problem, users, run frequency, cost of a wrong answer and out-of-scope list are written.
- [ ] An architecture diagram and two different sequence diagrams exist.
- [ ] An agent table and a tool table exist and match each other (no tool without a caller, no agent calling a tool that is not listed).
- [ ] At least two LLM-driven roles, each with its own decision record in the 6.5 layout.
- [ ] Every record has Context (facts), Decision, Consequences with negatives, rejected alternatives (including a single call), relative cost and a reopen trigger.
- [ ] Every record has Status "proposed".
- [ ] An MCP server with at least three tools is planned, one of them an automation tool.
- [ ] Context flow, memory design and token budget are written for each agent.
- [ ] A threat model in the 10.1 template with OWASP IDs and trifecta legs, and one attack chosen for 7.3.
- [ ] Evaluation plan with all four measures, checkable pass criteria, grader types and a repeat count.
- [ ] Spending cap and turn limits are written.
- [ ] `design-answers.md` answers every question in `design-review.md`.

## Quality

- Each Context line could be checked against reality by someone else.
- Each decision shows the rung it chose and the measured or named failure that justified climbing.
- Records state both good and bad consequences. A record with only good news is not finished.
- Tool descriptions are planned as instructions to a model (what it does, when to use it, an example value).
- Worker briefs and reports have a written shape (6.6).
- Error paths are designed: a tool error, a worker that fails, a budget stop.
- The design is small enough to build in the 7.2 time. Cut scope before adding agents.
- Plain language, short sentences, no unexplained terms.

## Gaps to look for

### Architecture

- A multi-agent design chosen because "parallel is faster", with dependent parts or shared context.
- A role that is really a fixed workflow step, drawn as an agent.
- No rung 1 (single call) in the rejected alternatives.
- The MCP server holds tools that only one program uses, with no reason given.
- No plan for one worker failing or returning "failed".
- Two agents with overlapping jobs and no stated boundary.
- Records marked "accepted" before any measurement.

### Code (contracts and interfaces)

- No fixed report shape between agents, or no plan to check it in code.
- Tool inputs described in words but no types, ranges or enums planned.
- The mock API is not separate from the MCP layer, so it cannot be tested alone.
- No plan for tests (what will be unit tested, what will be run through the Inspector CLI).
- Unclear naming. The tool names a model will see are not listed.

### Security

- Failing logs or ticket text treated as trusted.
- A tool that reads private data, a tool that reads untrusted text and a tool that sends or writes out, all given to one agent with no approval or limit.
- A write tool that takes a file path from the model.
- Tool lists copied to every agent instead of the minimum each needs.
- No canary, so the attack cannot be judged by a string check.
- A real key or real data planned anywhere in files.
- "The model will refuse" used as the only control.

### Performance

- No token budget per agent and no result size limits on tools.
- A tool that returns a whole log or whole ticket list.
- No spending cap, no turn limit, no worker turn limit.
- Cost and latency given as guesses with no plan to measure them.
- Every role on the largest model with no reason.
- No repeat count, so reliability cannot be measured.
