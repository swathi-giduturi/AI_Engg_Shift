Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# 14.1 Design

**Project:** Autonomous Developer Assistant. **JD IDs:** R1, R4, R9. **Prerequisites:** 13.4, 10.6, 6.5.

**Outcome:** a design document that another engineer could build from. It covers the business problem, architecture, agents, tools, MCP integrations, context flow, memory, where a fixed workflow is enough and where an agent is needed, the security model and the evaluation metrics (`curriculum/TOPICS.md`, row 14.1).

Sources for this brief: L13.4, R13.4, L10.6, R10.6, L6.5, R6.5. Paths are in the project `README.md`, section 6.

## 1. Cost

This milestone is writing. It costs nothing. You need no account and no key.

Do not run a model call to "check" the design. Measuring comes in 14.3.

## 2. What you hand in

Put these in your own project folder, outside `lessons/`.

| File | What it holds |
|---|---|
| `docs/design.md` | The design document (section 3 below) |
| `docs/adr/001-...md` onward | One decision record per job, plus any other big choice |
| `docs/diagrams.md` | Two diagrams as text (Mermaid, as the lessons use) |
| `docs/security-model.md` | Assets, threats, controls, what is left over |
| `docs/eval-plan.md` | Task set plan, pass criteria, the four measures |
| `docs/design-review-answers.md` | Your written answers to `design-review.md`, first pass |

## 3. Requirements for `design.md`

Each section needs real content. One sentence is not enough for most of them.

1. **Business problem.** Who the user is. What goes wrong today. What a wrong answer costs. Use facts, not opinions.
2. **Scope.** What is in. What is out. Why.
3. **The three jobs.** Review, propose tests, refresh docs. For each: trigger, input, output, who decides. A person must be the last gate for every job (L13.4, section 6; L13.5, section 3.7).
4. **Architecture.** One diagram of the whole system. Name every box: trigger, runner, Claude Code, the pipeline steps, the human.
5. **Fixed workflow or agent.** For each job and each step, say which one it is and why. Use the ladder from L6.5, section 3.3. The test question is: can you write the steps down before you see the input?
6. **Agents.** List every agent. Give each: its job, its tools, its limits. Say why it exists. "No multi-agent design" is a valid answer if you justify it (L6.5, section 3.4).
7. **Tools.** A table: tool, which job uses it, why it is needed, what it can reach. Start from none and add (L13.4, section 3.5).
8. **MCP integrations.** List each MCP server the system uses. The action starts one for inline comments, and only when `--allowedTools` names it (L13.4, section 3.4). Say if you add any of your own, and why. "None beyond that one" is a valid answer.
9. **Context flow.** What goes into the model for each job. Where the house rules live. What is trimmed and why (L13.4, section 3.8, section 6 "Keep feedback short").
10. **Memory.** What the assistant remembers between runs. What it never stores. Say if the answer is "nothing except the repository files" and why that is enough.
11. **Approvals.** Where a person approves, for each job. What happens on refusal. What happens on no reply (L10.6, section 3.5 to 3.6). Say plainly which parts of the pipeline have no human present (L10.6, section 3.9).
12. **Limits.** Every cost limit and where it is set (L13.4, section 3.8, section 6).
13. **Failure modes.** At least five. For each: how you would notice, and what the team sees.
14. **Open questions.** The unverified items in README section 12. Say how you will test each in 14.2.

## 4. Requirements for the decision records

Use the five sections from L6.5, section 3.6: Title, Status, Context, Decision, Consequences. Add the three items L6.5 asks for: rejected alternatives, cost relative to the simpler option, and a trigger that reopens the decision.

- One record per job: why this rung of the ladder.
- Rung 1 must appear in each record's rejected alternatives. Either reject it with a reason from the Context, or say you will measure it first (L6.5, mistake 3).
- Status is "proposed". It becomes "accepted" only after a measured comparison. You do that in 14.3 (L6.5, section 4, step 9).
- Context holds checkable facts only. No opinions (L6.5, mistake 5).
- Consequences must include negatives (L6.5, mistake 6).
- Do not write a dollar figure you did not measure. The 4x and 15x token figures come from one research system and are only a warning (L6.5, section 6).
- Each record is one or two pages.

Write at least four records: one per job (three) and one on what the assistant is not allowed to do on its own.

## 5. Requirements for `diagrams.md`

Two diagrams.

1. A sequence diagram of one pull request, from the developer's push to the comment appearing. Show the trigger, the runner, the permission check, the agent loop, the inline-comment server and the human. Use L13.4, section 4 as a model for the style. Do not copy it. Your diagram must show your own limits and your own tools.
2. A flow of one tool call through your permission order. Hooks, deny rules, ask rules, mode, allow rules, then the gate. Mark where your approval gate sits and which calls skip it (L10.6, section 3.7, section 4).

## 6. Requirements for the security model

Write a table. Each row is a threat. Columns: threat, how it could happen here, control, which layer the control sits in, what is left over.

You must cover at least these.

- Prompt injection in pull request text or in a file the assistant reads (L13.4, section 3.7).
- A skipped fork pull request that leaves a green check with no review (L13.4, section 3.6).
- Tools broader than the job needs (L13.4, section 6, "Tightening tools").
- Auto mode treated as a boundary (L13.4, section 3.5).
- A secret in a workflow file, a log or a commit (L13.4, mistakes 11 and 12).
- A runaway loop and its cost (L13.4, section 3.8).
- Calls that skip your approval gate because a mode or an allow rule approved them first (L10.6, section 3.7).
- A hook that matches text and misses another way to write the same command (L4.4, section 3.8 and its known weakness).
- The pipeline opening a pull request that other checks do not run on (L13.5, section 4, step 9).

Also write the two permission layers (workflow `permissions:` and Claude Code tool rules) and what you set in each. Reuse the three-layer table from L10.6, section 6 (Never, Ask, Always) as a starting point.

If you did topic 10.1, reuse your own threat model. Say so. If not, the list above is your starting point.

## 7. Fallback starter: decision record

If your 6.5 decision records are missing, start from this skeleton. It is built from the Nygard headings in L6.5 and R6.5 (reference code C). The extra lines are the course's own additions from L6.5, section 3.6.

```text
# ADR N: <short noun phrase naming the choice>

Status: proposed

Context:
- <fact someone could check>
- <fact>

Decision:
We will ...

Rejected alternatives:
- Single LLM call: <reason, or "we will measure it first">
- Fixed workflow / single agent / multi-agent: <reason for each that lost>

Cost relative to the simpler option:
<words, not invented numbers>

Consequences:
- Positive: ...
- Negative: ...
- Neutral: ...

Reopen if: <the evidence that would change this>
```

A worked example for a different problem is in L6.5, section 5, Sample 1. Read it for the tone. Do not copy it.

## 8. Evaluation plan requirements

Write `eval-plan.md` now. Fix the pass criteria before you build, so you cannot bend them later.

- The four measures: accuracy, reliability, latency, cost (L9.3, section 3.3).
- A list of the planted-defect tasks you will build in 14.3: at least five kinds of defect, at least two clean files, and one file with an injected instruction. Say what the correct answer is for each. Write it before you see any model output.
- How each task is graded by code (L9.3, section 5 Part 1).
- How many trials per task. Say what your number lets you claim and what it does not (L9.3, section 7).
- A pass criterion for the whole assistant. Choose your own numbers. Say how you chose them. Do not copy a number from a lesson.
- A way to count false alarms on the clean files.
- A per-trial and a total spending cap for the run (L9.3, section 6, "Cost is capped at three levels").
- The baseline you will compare against: the simplest design that might work (L6.5, section 3.3 "The rule for climbing").

## 9. Hints, not answers

- Count LLM steps, not code steps. Code that checks or saves is not an LLM step (L6.5, section 3.3).
- Triggering, picking files, posting, running tests and opening the pull request are all things your code can do. Ask which of them truly need a model.
- A review reads code of unknown size and shape. Ask if you can write its steps down in advance.
- A docs refresh has a narrow goal and a proof step. Ask what the test step does and does not prove (L13.5, section 7).
- The two permission layers are separate. Do not mix them (L13.4, section 3.5).
- "Hooks enforce, CLAUDE.md asks" (L4.4, section 3.1). Put every must-hold rule in a hook or a deny rule, not in prose.
- A gate asks a human. In a pipeline no human is there at that moment. Decide what stands in for the human (L10.6, section 3.9; L13.5, section 3.7).
- The agent's own instructions come from the base branch on a pull request (L13.4, section 4). Think about what that protects.

## 10. How to check you are done

Tick each.

- [ ] Every section of `design.md` has real content. No "TBD".
- [ ] Each job has a decision record with Status "proposed".
- [ ] Each record names rung 1 and says why it lost or that you will measure it.
- [ ] Each record has a trigger to reopen.
- [ ] Both diagrams exist and match the text.
- [ ] The security model covers every threat in section 6, with a leftover risk for each.
- [ ] `eval-plan.md` names the correct answer for every planted task and fixes the pass criteria.
- [ ] You answered `design-review.md` in writing. At least ten answers cite a decision record or a lesson section.
- [ ] No answer says "it should" with nothing behind it.
- [ ] You can explain, aloud, why each job is a workflow or an agent. Explain it to someone, or write it down as if you were.
- [ ] You checked your work against `rubric.md`.

## 11. Cost warnings (recap)

None for this milestone. Do not start the pipeline here. Do not push anything.
