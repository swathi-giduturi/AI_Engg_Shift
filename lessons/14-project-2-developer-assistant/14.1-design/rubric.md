# 14.1 Design: rubric

Grade your own work. Be strict. Score each item: met, partly, or not met. A "partly" is not a pass.

## Must-have

All of these must be met.

- [ ] The business problem names a user, a failure today, and the cost of a wrong answer. It uses facts.
- [ ] Scope lists what is in and what is out.
- [ ] Each of the three jobs has a trigger, an input, an output and a named human decision.
- [ ] No job merges anything on the model's word.
- [ ] Each job and step is labelled workflow or agent, with a reason that passes the test "could you write the steps down in advance?"
- [ ] There is one decision record per job. Each has the five sections, rejected alternatives, a relative cost in words, and a reopen trigger.
- [ ] Every record's Status is "proposed". None is "accepted" without a measurement.
- [ ] Rung 1 (one model call) appears in every record.
- [ ] A tool table exists. Each tool has a reason. No tool is listed "just in case".
- [ ] MCP integrations are listed, including the inline-comment server. Or the document says there are none, with a reason.
- [ ] Context flow and memory are written down. What is never stored is named.
- [ ] Approvals: refusal and no reply are both described. The no-reply path fails closed.
- [ ] The document says where no human is present, and what stands in for one.
- [ ] The security model covers every threat listed in the brief, section 6.
- [ ] Both permission layers are named, with what is set in each.
- [ ] Every cost limit is listed with where it is set.
- [ ] `eval-plan.md` fixes the correct answers and the pass criteria before any build.
- [ ] Both diagrams exist and match the text.
- [ ] No secret, no real data, no invented price or benchmark number anywhere.

## Quality

Aim for most of these.

- [ ] The ladder is used honestly. At least one job lands on a lower rung than you first expected, or you explain why not.
- [ ] Context sections are checkable. Nobody could say "that is an opinion".
- [ ] Consequences list negatives that are real, not token ones.
- [ ] Each failure mode says how you would notice it.
- [ ] The design says what can be tested with no model call, and what cannot.
- [ ] The open questions from README section 12 each have a test plan.
- [ ] Short sentences, plain English, terms defined at first use.
- [ ] Records are one or two pages each.
- [ ] A new reader can say what to build first.
- [ ] Your written answers to `design-review.md` are specific and cite your records.

## Gaps to look for

### Architecture

- A multi-agent design with no named problem that one agent could not solve.
- Skipping rung 1.
- A decision record whose Context contains opinions ("a workflow would be too rigid").
- Context sections that argue instead of state facts.
- An agent chosen for steps you could list in advance.
- Consequences that are all good news.
- A record marked "accepted" before any measurement.
- No place where the model's decision ends and the code's decision starts.
- A pipeline step that depends on the model's statement that it worked, with no step outside the agent to check it.
- A review made a required check by itself, with the fork-skip hole ignored.
- No answer for what happens when the review skips a pull request.

### Code

- The design cannot be tested without paying for model calls.
- No plan for testing the hooks and the gate by hand.
- A design that needs code the lessons never taught, with no note that it is new work.
- No stable names: tools, files and jobs named differently in different documents.
- The evaluation plan has no way to run with a mock agent.
- Open questions listed but with no test plan.

### Security

- Auto mode treated as the boundary.
- Tool list broad because "it is easier".
- A must-hold rule placed only in the approval gate, which some calls skip.
- A must-hold rule placed only in `CLAUDE.md`.
- Hook plan that matches only one spelling of a bad command.
- Fork pull requests, drafts and trivial pull requests not considered.
- No plan for the case that the pull request text carries instructions.
- Secrets not mentioned, or a plan that stores them in a file.
- A log plan that records whole tool inputs.
- No statement of what the design does not protect against.

### Performance

- No limits listed, or only the budget flag.
- A budget set at exactly what you can afford. The cap is an estimate and can be passed.
- No concurrency plan for two updates to one pull request.
- No plan to keep findings short (top N, file and line).
- No worst-case cost for one run.
- No trial cap and no total-budget check in the evaluation plan.
- No mention of how a large change is handled.
