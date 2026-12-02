Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# 12.1 Design: rubric

Mark yourself honestly. Mark each item Yes, Partly or No. Write one line of evidence for each Yes.

## Must have

All of these must be Yes to pass.

- [ ] `problem.md` names the business problem, three personas in different access groups, and what you will not build.
- [ ] One architecture diagram and one sequence diagram exist.
- [ ] The sequence diagram marks the step where permission is enforced.
- [ ] The access rule is one sentence: a user may see a chunk if and only if a stated condition holds.
- [ ] The rule is enforced in code, not in a prompt. The design says where.
- [ ] No tool lets the model choose which user it acts for.
- [ ] An access table for tools exists, with a before and after. Each remaining row has a reason.
- [ ] A decision record covers fixed pipeline against agent against hybrid.
- [ ] A decision record covers single agent against multi-agent.
- [ ] Memory design says what is stored, what is never stored, and how it stays per user.
- [ ] Memory design covers read, update and correct.
- [ ] Tracing plan names the spans and a request ID.
- [ ] Audit plan lists events and fields, and what stays out.
- [ ] The threat model has at least five threats. Each has a control and a named test.
- [ ] The evaluation plan has pass criteria with numbers, written before measuring.
- [ ] The cost plan has a per-question cap, a total limit and the worst-case arithmetic.
- [ ] You answered `design-review.md` in writing.

## Quality items

These show care. Aim for most of them.

- [ ] Decision records use your own measured numbers, or say plainly that they are guesses.
- [ ] Every record says what would make you change the choice.
- [ ] The design says what a user sees when nothing is visible to them, and why that message does not reveal that restricted documents exist.
- [ ] Context flow states chunks per search and what a result contains.
- [ ] The design says what happens when a run hits a cap.
- [ ] The pass criteria separate simple questions from multi-part questions.
- [ ] The design says how capped and failed runs are counted.
- [ ] Each pass criterion says how it is measured.
- [ ] Open questions and unverified assumptions are listed. For example whether the Agent SDK exposes the memory tool.
- [ ] Diagrams and text agree with each other.
- [ ] Plain English. Short sentences. Terms defined once.

## Gaps to look for

Read your design and look for these.

### Architecture

- An agent that exists with no recorded reason.
- Multi-agent chosen because it sounds advanced, not because a single agent fails.
- A single diagram that hides who enforces what.
- Permission enforced only in the model's prompt or only after the model has seen the text.
- No answer for "what if nothing is visible to this user".
- Memory shared across users, or keyed by something the model can choose.
- A plan that depends on one unverified SDK behaviour, with no fallback.
- Design that cannot be tested. A rule with no test.

### Code (design level)

- Tool inputs that are not described. What does the model pass? What does the code add?
- No plan for the failure of a tool handler.
- No plan for the case where `ResultMessage` carries no answer (a capped run).
- A memory handler described with no path check, no size cap and no expiry.
- No plan for tests that run with no model call.

### Security

- A threat model with fewer than five rows, or with rows that have no test.
- Ignoring that a title, a chunk ID or an error message can leak a restricted document.
- Trusting the model to refuse to store secrets. Source: the 8.2 lesson says it "usually" refuses.
- Allowing the agent to write to memory from document text. That turns one injection into a lasting one.
- Audit log that stores raw tool input, full results or real names.
- No decision on what happens when the audit log cannot be written.
- Treating `allowed_tools` as a restriction. It only approves.
- Secrets planned in a file instead of an environment variable.

### Performance

- No per-question cap in turns and dollars.
- No total spending limit.
- No worst-case arithmetic for the evaluation.
- Pass criteria with no latency or cost figure.
- A plan that reports only averages, or only one run per question.
- No plan to keep tool results small. The 8.8 lesson shows that each extra search re-sends the conversation.
- No plan for a local no-cost test route.

## Result

- Pass: every must-have is Yes.
- Not yet: any must-have is Partly or No. Fix those first, then re-mark.

Write the gaps you found on yourself in `design/gaps.md`. Come back to them in 12.3.
