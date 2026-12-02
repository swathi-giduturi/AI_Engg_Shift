# 6.4 Interview questions — workflow and agent patterns

Five core questions (plus two added 2026-11, on planning and reflection, and five senior-level questions added 2026-11 in the deepening: questions 8 to 12) an interviewer may ask for an agent engineering role. They map to JD line R1 (design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my triage comparison I measured ..." is stronger than a general statement.

---

## Question 1 — What is the difference between a workflow and an agent? Which do you start with?

**A strong answer contains**

- The definitions: in a workflow, models and tools are orchestrated through predefined code paths. In an agent, the model dynamically directs its own process and tool use.
- The practical test: can you point at the line of your code that says "now do step 2"? If yes, it is a workflow.
- The guidance: start with the simplest solution, such as a single call with retrieval and examples, and add complexity only when it demonstrably improves outcomes.
- The cost of agents: higher cost, and the potential for compounding errors. Agentic systems often trade latency and cost for better task performance.
- When an agent fits: open-ended problems where it is hard or impossible to predict the number of steps.
- Your own example: the same task built both ways, with your measured numbers.

**A common weak answer**

"An agent is smarter and can use tools; a workflow is a fixed script." This describes capability, not control. It does not say who decides the next step, and it makes the agent sound like the default upgrade. It also never mentions measuring.

---

## Question 2 — Walk me through the workflow patterns you know and when you would use each

**A strong answer contains**

- **Fixed chain:** sequential calls with a gate in between. Use it when the task decomposes cleanly into fixed subtasks. It trades latency for accuracy, because each call has an easier job.
- **Routing:** classify, then send to a specialised follow-up. Use it when there are distinct categories. Easy inputs can go to a cheaper model.
- **Parallelization:** sectioning (independent subtasks at the same time) for speed, and voting (the same task several times) for confidence. Your code combines the outputs.
- **Evaluator-optimizer, a checker reviewing a writer:** needs clear evaluation criteria and measurable value from refinement. It costs two calls per round and needs a hard cap.
- A mention that orchestrator-workers is different, because the subtasks are decided per input by a lead model. It is the pattern for later.
- A price for each pattern, not only a benefit. A strong answer also says when not to use one.
- A real combination: route, then chain, then check before sending to a customer.

**A common weak answer**

A list of the names with one-line definitions and no trade-offs. Or "I'd use parallelization to save money", which is wrong: parallel steps buy speed, not savings, and voting multiplies the cost.

---

## Question 3 — How would you fairly compare a workflow and an agent for the same task?

**A strong answer contains**

- Same task, same model, same input set, and several runs of each, because agent runs vary in turns and cost.
- Correctness as a number: a pass/fail check in code against a known expected answer, reported as "passed N of M".
- Speed as wall-clock time around the whole run.
- Cost as the sum of `total_cost_usd` over every call and every run, labelled an estimate.
- The spread, not only the average: the cheapest and dearest run of each.
- A statement of what you expected and the willingness to be wrong: the fixed workflow is expected to be cheaper and steadier on a task with known steps, but your numbers decide.
- Limits on the agent run (`max_turns`, `max_budget_usd`) during the test.

**A common weak answer**

"I ran both and the agent felt better." Or one run each with a single cost figure and no mention of correctness. An interviewer hears an opinion, not a measurement, and no awareness that agent runs differ from one another.

---

## Question 4 — How do you track cost in an Agent SDK pipeline, and what can mislead you?

**A strong answer contains**

- Read `total_cost_usd` from the `ResultMessage` of every call, whatever its `subtype`. Error results carry cost too.
- In Python the field can be `None`, so use `or 0`.
- Independent `query()` calls each report only their own cost, so you add them up. A resumed session's result already includes its earlier spend, so you do not add it twice.
- Cost figures are client-side estimates from a bundled price table. They can drift when pricing changes, with an unrecognised model, or with different billing rules. Use them for development insight and approximate budgeting.
- `max_budget_usd` is a stop based on the estimate, and the estimate can pass the value, so leave headroom.
- `usage` counts only the top-level loop, while `total_cost_usd` and `model_usage` include subagents. Prompt caching is automatic, and `cache_creation_input_tokens` and `cache_read_input_tokens` show in `usage`.
- With `error_max_budget_usd`, `usage` omits the response that crossed the budget while `total_cost_usd` includes it.

**A common weak answer**

"I print `total_cost_usd` at the end." This ignores sums over several calls, errors that still cost money, the `None` case, and that the figure is an estimate. A second weak answer treats the number as the bill.

---

## Question 5 — A checker-reviews-writer loop is burning money in production. What do you look at?

**A strong answer contains**

- First, the cap: is the loop bounded by a counter such as `MAX_ROUNDS`, or does it run until the checker says yes? Each round is two calls.
- What happens when the cap is reached: a clear failure returned to the caller, with cost, and not the last draft passed off as good.
- The checker's criteria: if the prompt only says "is this good?", verdicts flip between runs and the loop does not converge. The pattern needs clear evaluation criteria written into the prompt.
- Whether the checker returns structured output your code can branch on, with a gate for missing or invalid data.
- Whether the feedback actually reaches the next writer prompt. Each call has no memory, so it has to be in the prompt.
- Whether the refinement gives measurable value at all. If a single call passes your correctness check, the loop is waste.
- Evidence first: look at cost per round from the logged results before changing anything.

**A common weak answer**

"I'd lower the temperature" or "I'd switch to a cheaper model", before looking at the loop itself. A second weak answer is "I'd raise the budget", which treats a design problem as a limits problem.

---

## Question 6 (added 2026-11) — When would you add a planning step to an agent system, and how would you build and test it?

**A strong answer contains**

- What a plan is: a list of steps written down before the work starts. Anthropic's wording is that agents "plan and operate independently" and that showing the planning steps is a core principle (transparency).
- Two builds. In code: one planner call returns a structured list, your code gates it, caps its length and loops over the steps, so you hold control (a workflow). Inside the agent: the agent's own todo list (`TaskCreate` and related tools) or `permission_mode="plan"`, so the model holds control and you can watch or approve the plan.
- That every worker call in the code version is a new session, so each prompt carries the task, the plan and the results so far.
- The price: one extra call, plus one per step. It is worth it only when the task has several dependent steps. Not for a one-step task.
- How to test it: same task, model and inputs, several runs each, against the plain agent. Cost summed and labelled an estimate, correctness as a pass/fail check in code, wall-clock time. Test one task where a plan should help and one where it should not.
- Honest naming: "planning pattern" is community vocabulary, not a named pattern in the core Anthropic article. Plan mode and task tools are Emerging, and task-tool defaults depend on the model and version.
- Your own example, such as the lab step 11 table.

**A common weak answer**

"Planning makes agents smarter, so I always add a planner." This ignores the cost of the extra call, says nothing about who holds control, and offers no measurement. A second weak answer treats plan mode as a safety guarantee without knowing it is a permission mode with a callback for edits.

---

## Question 7 (added 2026-11) — How do you make a reflection loop (a model checking its own work) reliable?

**A strong answer contains**

- Reflection is the evaluator-optimizer shape: generate, evaluate, feed feedback back, repeat.
- The weak point: a checker that is the same model with the same prompt and no real signal is weak. Verdicts flip or it approves everything.
- Ground truth: use a check backed by code where you can (tests, a schema check, a rule list) and feed its result back. A model checker may add judgment on top, after the code check passes.
- Clear written criteria in the checker's prompt if a model checks. If you cannot write the rules, do not use the pattern.
- Two safeguards: a cap on rounds (the cookbook loop has none and stops only on PASS) and an early stop on a pass. On exhaustion, return a clear failure, not the last draft.
- Feedback must reach the next writer prompt, since each call has no memory.
- Cost: each round adds a writer call, and a checker call if a model checks. Log cost per round.
- A caveat from your own code: a crude check (for example splitting sentences on periods) can fail good output, so test the check itself.

**A common weak answer**

"I ask the model to double-check its answer and loop until it says it is happy." No cap, no real signal, no criteria, and no cost thinking. A second weak answer says reflection always improves quality, with no evidence from a measurement.

---

## Question 8 (added 2026-11, deepening, senior) — Design a router that sends easy tickets to a cheap model. How do you make it safe, and how do you know it works?

**A strong answer contains**

- The shape: a cheap model classifies, code looks up a handler, and each handler gets a specialised prompt and, where it is safe, the cheap model. Anthropic's own routing examples include sending easy or common questions to a smaller model and hard or unusual ones to a more capable one.
- Make the label machine-checkable: structured output with the label as an enum (`output_config.format`, or `messages.parse` with a Pydantic model), an explicit `unsure` or `other` value, and a gate in your code as well. State that a valid label can still have no handler, so the lookup is `.get(key, default)`, not `routes[key]`. The cookbook's `route` does a plain dictionary lookup and raises `KeyError` on an invented key.
- A real fallback path: `unsure` and parse failures go to the stronger model or to a clarifying question. Be honest that the core Anthropic page gives no low-confidence rule, so this is design choice and Emerging practice.
- Evidence, not trust: test the cheap model as the router on labelled examples first, log route counts in production, spot-check by hand. A router that is wrong 10% of the time silently makes 10% of answers wrong.
- The cost reasoning with numbers if you can: an extra classify call, against the saving from cheap replies. Say how you would measure it (cost from tokens times the price table, labelled an estimate).
- A caution about what you did not verify: what the parse call does on a validation failure and whether that call is billed.
- Your own example: lab step 14 or exercise Part 3.

**A common weak answer**

"I'd ask the model which category it is and use a dictionary to pick the prompt." No constraint on the label, no `unsure`, no fallback, no measurement. A second weak answer claims the cheap router always saves money without counting the extra call or the misroutes.

---

## Question 9 (added 2026-11, deepening, senior) — Your team built the workflow on the Client SDK and the agent on the Agent SDK, and the agent lost on cost by a wide margin. How do you decide whether the conclusion is fair?

**A strong answer contains**

- Two skews: the cost figures come from different methods (tokens times a price table you maintain, against the Agent SDK's client-side `total_cost_usd` estimate), and the Agent SDK adds Claude Code's own prompt, tools and context handling, so some of the gap is overhead.
- The fix: three arms. Workflow on the Client SDK; agent on the Client SDK (the tool loop from the Messages API); agent on the Agent SDK. Cost for the first two from `usage` tokens times prices, for the third from `total_cost_usd`. Label each figure. Same model, same effort, same tasks, since hidden thinking tokens can differ.
- Correctness as a code check, speed as wall-clock, and time to first token only where it was measured (streamed workflow steps). Be explicit that the agent's time to first token was not measured, and that the meaning of `duration_ms` against `duration_api_ms` could not be verified.
- Statistics: several runs per task, a pass rate with a standard error per arm, and a paired comparison across tasks. "Not significant" when the gap is within about two standard errors (say it is a rule of thumb). The 1,000-question figure from the error-bars paper is not a rule for a small set.
- What would change your mind, and what you would report: number of tasks and runs, and the limits of the data.
- Your own example: lab steps 6, 14 and 17.

**A common weak answer**

"The agent is more expensive, so use the workflow." It compares two cost methods as if they were one, ignores the overhead, gives no spread and no significance, and treats a single run as the answer. A second weak answer demands a thousand test cases because "a paper said so".

---

## Question 10 (added 2026-11, deepening, senior) — A workflow step that calls the API times out in production and the whole job overruns its time limit. Walk me through what happened and how you would harden it.

**A strong answer contains**

- The default behaviour: the SDK retries connection errors, timeouts, 408, 409, 429 and 5xx up to two more times, waiting for `retry-after` or a short exponential backoff. A 20 s timeout can therefore take about 60 s plus backoff before your code sees `APITimeoutError`. The default timeout is 10 minutes.
- The fixes: set `timeout` and `max_retries` per step; put one overall deadline (for example `asyncio.wait_for`) around the whole workflow and keep partial results; log the status code and the `_request_id`.
- Catch order: `APITimeoutError` before its parent `APIConnectionError`. `APIStatusError` carries `status_code`.
- What retry cannot fix: a 429 from a tier spend cap has no `retry-after` and keeps failing; a stream that fails after a 200 is not retried by the SDK, and the reader gets an exception.
- Idempotency: retry only steps that are safe to repeat. A step that sends an email needs an idempotency design first, such as a key the receiver honours. Be clear that this is your design, because the docs say only that retries apply to certain errors.
- Observability: `ANTHROPIC_LOG=debug` to watch retries, and the retry and failure counts as a metric.
- A fallback decision: stop, fall back to another model, or report failure, chosen per step.
- Your own example: lab step 16.

**A common weak answer**

"I'd increase the timeout." That makes the overrun worse, because retries multiply it. Or "I'd add my own retry loop around the SDK", which stacks retries on top of the SDK's, with no thought for side effects or a deadline.

---

## Question 11 (added 2026-11, deepening, senior) — Where would you use voting or a parallel guardrail, and how do you combine the results?

**A strong answer contains**

- The patterns: voting runs the same task several times (Anthropic's examples are several prompts reviewing code for vulnerabilities, or evaluating different aspects of whether content is inappropriate). A parallel guardrail runs a screen beside the answer rather than in series.
- The honest limit: the core page gives no rule for combining votes, breaking ties or handling a disagreement between the screen and the answer. Everything below is design advice, Emerging.
- Voting design: an odd number of voters for yes/no; a strict majority; `no_majority` goes to a stronger model or a person; an unparsable vote is its own value; record the split; vary the prompts or models because identical voters make correlated errors; cost multiplies by the number of voters.
- Guardrail design: start both calls together and hold the answer until the screen returns; release only on a clear pass (fail closed), so a screen that errors or says something unclear blocks; cancel the answer task and wait for it to finish; accept that it saves time but not money, because both calls are paid even when the screen blocks.
- The false-block price and who decides it: a stricter screen blocks real customers.
- Rate limits: many parallel calls can hit them.
- Your own example: lab step 15, exercise Part 3, debug Part B.

**A common weak answer**

"Run it three times and take the majority" with no mention of ties, unparsable answers, cost or correlated errors. Or "run the screen in parallel to save money": parallel saves wall-clock time and still pays for both calls. A guardrail that releases the answer when the screen's reply is anything but "yes" fails open.

---

## Question 12 (added 2026-11, deepening, senior) — How do you design tools for an agent, and where does the idea of ReAct come in?

**A strong answer contains**

- The agent-computer interface (ACI): Anthropic says to invest as much effort in it as in human interfaces. Put yourself in the model's shoes; write the description like a docstring for a junior developer, with example usage, edge cases and input format; test with many example inputs.
- Poka-yoke: change the arguments so mistakes are hard. Anthropic's example: always require absolute filepaths. Constrain arguments with enums or patterns (note that whether `pattern` is accepted in the SDK's schema was not checked, so test it).
- Errors the model can act on: return an error result that says what failed and what to try, rather than letting a raw exception reach the model.
- Tool count: the page gives no "too many" number. Tool search (on by default for SDK MCP tools) defers schemas, and with it off every tool takes context on every turn. Start with two or three well-described tools and test them before blaming the agent.
- Annotations such as `readOnlyHint` affect parallel calls and are metadata, not enforcement. `allowed_tools` pre-approves; it does not restrict.
- Loop controls: a maximum number of iterations, `max_turns` and `max_budget_usd`, and tests in a sandbox with guardrails.
- ReAct: the word is not on Anthropic's page. It comes from the 2022 paper "ReAct: Synergizing Reasoning and Acting in Language Models" (reasoning traces and actions interleaved). The free-running agent loop has the same shape; that mapping is a conclusion, so name the paper when you say it.
- Why it matters for your comparison: a vague tool description makes a good agent look bad.

**A common weak answer**

"I'd give it lots of tools so it can do anything." More tools cost context and invite wrong calls. Or "ReAct is Anthropic's agent pattern", which is wrong: it is a 2022 paper's term, and the mapping to the SDK loop is the engineer's own conclusion.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
