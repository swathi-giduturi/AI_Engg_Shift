# 6.5 Interview questions — choosing the architecture

Nine questions: five core questions, and four senior-level questions added 2026-11 (deepening). For each: what a strong answer contains, and a common weak answer. Practise answering out loud in about two minutes each. These support job description lines R1 (design agents and multi-agent workflows) and R9 (document patterns and mentor engineers).

---

## 1. "How do you decide between a fixed workflow, a single agent and a multi-agent system?"

**A strong answer contains**

- The framing: who decides what happens next, your code or the model.
- The simplicity rule: find the simplest solution possible and add complexity only when needed.
- A ladder with a single LLM call at the bottom, then a fixed workflow, a single agent, multi-agent.
- The deciding questions in order: can one call with context and examples do it; can you write the steps down before seeing the input; is the work wide and independent, or too big for one context window; does the value justify the token cost.
- The honest caveat: the procedure says where to start, and measurement says whether you were right.

**A common weak answer**

"Agents are the modern way, so I would use an agent, and multi-agent for anything complex." No criteria, no ladder, no mention of cost, and rung 1 never appears.

---

## 2. "A teammate wants multi-agent because the subtasks can run in parallel. What do you say?"

**A strong answer contains**

- "Parallel only helps when the subtasks are independent." Ask whether the parts share context or depend on each other.
- Parallel work is available in a fixed workflow too (parallelization, sectioning), so parallelism alone does not justify rung 4.
- The real reasons for rung 4: heavy parallelization on wide independent work, information beyond one context window, or numerous complex tools, and a task value that justifies the cost.
- The cost: Anthropic reports about 15 times the tokens of a chat for its multi-agent system, from one system, used as an order-of-magnitude warning and not a forecast.
- Propose a measured test of the lower rung before agreeing.

**A common weak answer**

"Sure, parallel is faster, so it is better." Or the opposite with no reasons: "Multi-agent is always too expensive." Both skip the question of independence and value.

---

## 3. "What is in a decision record for an architecture choice, and how do you know it is a good one?"

**A strong answer contains**

- The five Nygard sections: title, status, context, decision, consequences. Plus rejected alternatives with reasons, a relative cost, and a trigger that reopens the decision.
- The Context holds value-neutral, checkable facts. A reviewer judges the record by it, because if the forces are not stated, the decision cannot be checked.
- The Decision is in full sentences, active voice, "We will ...".
- Consequences list positive, negative and neutral results. A list with no negatives is a warning sign.
- Status is `proposed` until a measured comparison is done. Old records are superseded, not deleted. A record is one or two pages.
- A decision made once and recorded makes onboarding and mentoring easier (R9).

**A common weak answer**

"It explains what we built." No context, no rejected alternatives, no consequences, and it is written after the fact as a description of the code instead of a defence of a choice.

---

## 4. "Walk me through the cost and risk of choosing multi-agent, and how you would control them."

**A strong answer contains**

- Cost: each subagent makes its own API requests, which count toward the query's total cost. Anthropic's research system: about 4 times chat tokens for agents and 15 times for multi-agent.
- Failure modes reported in production: too many subagents for simple queries, vague delegation causing duplicated work and gaps, small changes cascading into large behaviour changes, harder debugging from non-determinism, and a lead agent waiting on each batch.
- Controls: `max_budget_usd` (no default, so you must set it), spawn depth (default 3, set 1 to stop nesting), concurrency (default 20), explicit objective, output format, tool guidance and boundaries in each subagent prompt, restricted tools per subagent, and full tracing.
- A subagent sees only the prompt string passed to it, so the instruction carries everything it needs.
- Match effort to the question: simple queries should get one agent.

**A common weak answer**

"It costs more, so we watch the bill." No named limits, no failure modes, no mention that subagents do not share context, and no plan to measure.

---

## 5. "You have a task where an agent works, but a fixed workflow might also work. What do you do?"

**A strong answer contains**

- Ask whether the steps can be written down before seeing the input. If yes, prefer the workflow, because it offers predictability and consistency for well-defined tasks and costs less in latency and tokens.
- Name the measurable difference you would look for (the 6.4 comparison: cost, speed, correctness on the same task set).
- Record the decision as `proposed`, state the rejected alternative and why, and set a trigger: for example, if the workflow's pass rate on the test set falls below the target, move up one rung.
- Real systems mix rungs: a workflow with one agent step, or routing easy inputs to a single call and hard ones to an agent.
- Start with the model API directly, and understand any framework's underlying prompts before using it.

**A common weak answer**

"Use the agent, because it can handle anything and I won't have to write the steps." This pays for flexibility the task does not need, gives up predictability, and names no evidence that the workflow fails.

---

# Senior-level questions (added 2026-11, deepening)

## 6. "Finance asks what the agent design will cost per month. How do you answer before anything is built?"

**A strong answer contains**

- The method: tokens per call x number of calls x price, then x tasks per month, then compare with the value of one task.
- Stated assumptions: the model, the date of the prices, token counts per call, and that input grows each turn in a loop, so a per-turn average is needed.
- What the estimate leaves out: caching, tool-definition and tool-use prompt overhead, web search charges, retries, and the tokenizer difference on newer models. Count tokens with the target model's ID.
- A range, not a point, and a plan to replace the invented numbers with real usage data after a pilot.
- The 4x and 15x figures from Anthropic's own system are an order-of-magnitude warning only, not a forecast.
- Cost caps in code (`max_budget_usd`) so the estimate being wrong does not become a bill.

**A common weak answer**

"Agents cost about 15 times more than chat, so multiply by 15." This copies one system's number as a forecast, shows no method, and gives finance a figure nobody can recompute.

---

## 7. "Anthropic says multi-agent works for research. Cognition says do not build multi-agents. Who is right?"

**A strong answer contains**

- Each position in its own terms: Anthropic reports a lead agent with parallel subagents paying off on breadth-first research, at about 15 times chat tokens. Cognition argues that actions carry implicit decisions, so context and full traces must be shared, and prefers a single-threaded linear agent.
- That the pages are about different task types: wide, independent, read-heavy work versus tightly coupled work such as writing code where pieces must match.
- The deciding factor: shared context and dependencies between the pieces. (Saying the two pages agree on this is a reading, and a strong answer says so.)
- A practical test with an example: a vendor comparison leans to Anthropic's side, a cross-file rename leans to Cognition's.
- That the area is unsettled and Emerging, so you decide per problem and measure, and you write the reopening trigger in the record.
- The cheaper steps before splitting: trimming tool results, compaction and just-in-time retrieval.

**A common weak answer**

"Cognition is just wrong because Anthropic has a production system," or the reverse. It picks a winner by authority, never names the task type or the shared-context factor, and offers no way to decide for the problem at hand.

---

## 8. "Design the autonomy and approval model for an agent that can edit code and push changes. Where does the human go?"

**A strong answer contains**

- Blast radius and reversibility as the guide: "what is the worst thing this design can do with its tools, and can it be undone?"
- Read-only steps in the autonomous part. Writes, sends and deletes behind an approval or a fixed code step.
- A scale such as suggest-only, act-with-approval and act-then-report, labelled as your own teaching aid and not an Anthropic standard.
- Approval placed before the irreversible action, not after every step, because a gate on every step makes the system slow to use. A cited basis: Anthropic's safety framework says humans should keep control "particularly before high-stakes decisions are made", and gives approval before cancelling subscriptions as an example.
- Stops in code: an iteration cap, a spend cap, per-step timeouts. Tracing so a reviewer can see what the agent did.
- Testing in a sandbox and a rollback path.

**A common weak answer**

"Ask the human every time to be safe." That is slow and trains people to click approve. The opposite weak answer is "the model is careful, so no approvals", which ignores that a push to a shared branch cannot be undone by the agent.

---

## 9. "When would you not use a framework or a hosted agent product, and how do you choose the surface?"

**A strong answer contains**

- The pattern is decided first (workflow, single agent, multi-agent). The surface is a separate choice: Client SDK (you own the tool loop), Agent SDK (Claude Code's loop in your own process), Managed Agents (Anthropic hosts it).
- Anthropic's framework advice: start with the API directly because many patterns take a few lines of code, and understand a framework's underlying prompts before adopting it.
- Managed Agents suits long-running or asynchronous work with minimal infrastructure. Its limits: it is a beta, it is not eligible for Zero Data Retention (except self-hosted) or HIPAA BAA coverage, and it is billed on tokens plus $0.08 per session-hour while running.
- Data sensitivity and compliance as the first filter, then who operates the hosting.
- A short record for the surface choice, such as a Y-statement, with a reopening trigger.

**A common weak answer**

"Use whatever has the most features" or "we use Managed Agents, so we need multi-agent". It confuses the surface with the pattern and mentions no compliance limit or cost model.
