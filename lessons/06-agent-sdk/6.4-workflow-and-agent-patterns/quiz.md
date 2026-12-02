# 6.4 Quiz — workflow and agent patterns

Ten questions, from easy to hard. Answer on paper first, then check the answers at the end. Questions 1 to 4 are easy, 5 to 8 are medium, 9 and 10 are hard. Questions 11 to 13 were added 2026-11 for planning and reflection (11 medium, 12 medium, 13 hard); they are scored separately below. Questions 14 to 19 were added 2026-11 (deepening) for Client SDK workflows, routing, voting, reliability, statistics and latency (14, 15 and 19 medium; 16 medium; 17 and 18 hard); they are scored separately too.

---

**1.** In one sentence each, define a workflow and an agent, using the idea of who decides the next step.

**2.** Which pattern is each of these?
(a) Classify a ticket, then use a different prompt for each category.
(b) Run the same task three times and compare the answers.
(c) One call writes a reply and another call criticises it, in a loop.

**3.** A script contains the lines `a = await step_one()` then `b = await step_two(a)`, with no model choosing the order. Is it a workflow or an agent? Why?

**4.** Name the three numbers the lesson measures when comparing a workflow with an agent, and say where each number comes from.

**5.** Step A of a chain returns a category. Step B is a second `query()` call whose prompt says "write a reply for the category you chose". What goes wrong, and what is the fix?

**6.** A `ResultMessage` has `subtype == "success"`, but you asked for structured output and `structured_output` is `None`. Should the next step run? What exactly does the gate test?

**7.** You run a workflow of two independent `query()` calls and print only the second call's `total_cost_usd` as "cost of the run". Why is that wrong? Give two further reasons why even the correct sum is not an invoice figure.

**8.** What does `allowed_tools=["Read"]` do, and what does it not do? What do you pass if you want to limit the built-in tools?

**9.** You are asked to build a checker-reviews-writer loop. (a) What two things must exist before the pattern is worth using? (b) What must the loop code contain so it cannot run for ever, and what should it return when that limit is reached? (c) What does each round cost?

**10.** A teammate runs the workflow once and the agent once, sees that the agent was cheaper and correct, and says "agents are cheaper, switch". Give four specific faults in this comparison and say what you would do instead. Then say what result the lesson expects on a task with known steps and why you should still trust your own numbers over that expectation.

**11. (added 2026-11)** You build plan-then-execute in code: a planner call returns a list of steps and your code loops over them. (a) Who holds control of the order, you or the model, and so is this a workflow or an agent? (b) Name three things your code must do with the planner's output before it runs the first worker. (c) Why must each worker prompt contain the task, the plan and the results so far?

**12. (added 2026-11)** A reflection loop uses the same model, with the same prompt style, as both writer and checker, and no test or rule. It approves almost every draft. (a) Why is this weak? (b) What does the lesson mean by "ground truth", and what is one example for a support-reply writer? (c) What two safeguards does every reflection loop need?

**13. (added 2026-11)** On a one-step task, the plan version of your pipeline cost more than the plain agent and was no more correct. On a task with four dependent steps, it was correct more often. A teammate says "always plan". Another says "never plan". What do you say, what is the evidence, and what would make you change your mind? Also say what you would check before trusting a todo-list demo that shows no `TaskCreate` calls at all.

**14. (added 2026-11, deepening)** Your workflow arm is built on the Client SDK and your agent arm on the Agent SDK. The report shows the workflow at $0.0031 (from token counts times prices) and the agent at $0.0420 (`total_cost_usd`). Give two reasons this comparison is skewed. Then describe the three-arm design that fixes it, and say how the cost of each arm is obtained.

**15. (added 2026-11, deepening)** A router asks the model for a free-text label and runs `routes[label]`. One ticket comes back labelled "Billing issue". (a) What happens? (b) Give four changes that make the router robust. (c) What does Anthropic's core page say about a low-confidence or fallback route?

**16. (added 2026-11, deepening)** A workflow step uses `Anthropic(timeout=20.0)` and the default retry setting. (a) Roughly how long can it wait before your code sees an error? (b) Which exception do you catch first, and why? (c) A 429 comes from a tier spend cap. Does retrying help? (d) Which steps may you retry? (e) What bounds the total time of the whole workflow?

**17. (added 2026-11, deepening)** You ran 10 tasks, three runs per arm per task, and the agent scored 7 points higher than the workflow. (a) What do you compute? (b) What does "paired" mean here? (c) When do you write "not significant"? (d) A paper recommends at least 1,000 questions for new evals. Does that number apply to your 10-task lab?

**18. (added 2026-11, deepening)** A screening step votes with four voters, and the code is `"yes" if yes >= len(answers) / 2 else "no"`, where yes means "safe to send". The split is 2-2. (a) What is wrong? (b) Fix it, in four points. (c) Why vary the prompts or models of the voters? (d) What does voting do to cost? (e) What does the core Anthropic page say about tie rules?

**19. (added 2026-11, deepening)** You want a latency column in the comparison table. (a) Define time to first token and wall-clock time. (b) How do you measure time to first token for a Client SDK workflow step? (c) What goes in the agent row, and why? (d) What could the lesson not say about `duration_ms` and `duration_api_ms`?

---

## Answers

**1.** A workflow is a system where models and tools are orchestrated through predefined code paths: your code decides the steps and their order. An agent is a system where the model dynamically directs its own process and tool use and keeps control over how it does the task: the model decides the steps. (Lesson 3.1.)

**2.** (a) Routing. (b) Parallelization, the voting variant. (c) Evaluator-optimizer, the checker reviewing a writer. (Lessons 3.3 to 3.5.)

**3.** A workflow. You can point at the lines that say "now do step one, then step two". Your code holds the order of the steps. The model fills in each step but does not choose what happens next. (Lesson 3.1, the simple test.)

**4.** Cost: the sum of `total_cost_usd` over the `ResultMessage` of every call, an estimate. Speed: wall-clock time, from a timer around the whole run. Correctness: a pass/fail check in code against a known expected answer. (Lesson 3.8. The second and third are the content team's advice.)

**5.** Each `query()` call starts a new session with no memory, so step B has no ticket and no category. It will give a generic reply or ask for the ticket. Fix: put everything step B needs in its own prompt, meaning the ticket text and the category your code read from step A's validated result. (Mistake 2. Passing `continue_conversation=True` or `resume` is possible but not the lesson's approach.)

**6.** No, the next step must not run. The gate treats the result as failed when `is_error` is true or `structured_output` is absent, even if `subtype` is `"success"`. After that, validate the data with your Pydantic model, and stop if it fails. (Mistake 6.)

**7.** Independent `query()` calls each report only their own cost, so the run's cost is the sum of every call's cost: `cost += cost_of(...)` for each. Printing the last one makes the workflow look cheap. Two reasons it is still not an invoice figure: the numbers are client-side estimates computed from a price table bundled in the SDK, and they can drift when pricing changes, when the SDK does not recognise a model, or when billing rules differ. Also `max_budget_usd` can be passed by a small amount. (Mistake 3, mistake 12.)

**8.** It pre-approves those tools, so they run without asking. It does not restrict Claude to only those tools. To limit the built-in tools an agent can use, pass `tools`. (Mistake 7.)

**9.** (a) Clear evaluation criteria (written rules for the checker) and iterative refinement that gives measurable value. If you cannot write the rules, do not use it. (b) A hard cap, such as `for _ in range(MAX_ROUNDS)`, not `while not passed`. When the cap runs out, return a clear failure and the cost so far, and do not return the last draft as if it passed. (c) Two calls per round, one for the writer and one for the checker, for as many rounds as it takes. (Lesson 3.5, mistakes 9 and 10.)

**10.** Faults (any four): (1) one run of each proves little, because agent runs vary in turns and cost; (2) the models or inputs may differ between the two versions; (3) correctness was not checked by a pass/fail test in code; (4) the workflow's cost may be only one step's cost, or failed runs may have been left out; (5) no spread was looked at (cheapest and dearest run). Instead: same task, same model, same input set, several runs each; correctness as "passed N of M"; cost as the sum over all runs, labelled an estimate; time as wall-clock. The lesson expects the fixed workflow to be cheaper and steadier on a task with known steps, and the agent to win when the steps are unknown. That is the content team's expectation, to be confirmed by your numbers: if they disagree, trust your numbers and work out why. (Lessons 3.8, 6, 7, mistake 11.)

**11. (added 2026-11)** (a) You hold control: your code runs the loop over the steps and the model only writes the list. So it is a workflow. If the model kept its own plan and chose what to do next, it would be an agent. (b) Gate it (stop if the result is `None`, `is_error` is true, `structured_output` is absent, or the data fails Pydantic validation, and treat an empty list as a failure), cut it to a maximum length, and be sure the cost of the planner call is counted. (c) Each call is a new session with no memory, so a worker that is not given the task, the plan and the earlier results cannot know them. (Lesson 3.9, section 4, mistake 2.)

**12. (added 2026-11)** (a) The checker has no real signal and no clear criteria, so it tends to agree with the writer, or its verdicts flip between runs (mistake 14). (b) Ground truth is a real signal from the environment, such as test results for a coding agent, used to judge progress. For a reply writer, a plain-code check: word count, banned words, a schema check. (c) A cap on rounds, and an early stop on a pass. The cookbook loop has no cap, so a task that never passes would loop for ever (mistake 15). (Lesson 3.9.)

**13. (added 2026-11)** Say: a plan is worth its extra call only where the task has several dependent steps; keep it for that kind of task, skip it for one-step tasks (mistake 16). The evidence is a comparison with the same task, model and inputs, several runs each, cost summed and labelled an estimate, and correctness as "passed N of M". One run each is not enough. Change your mind if more runs show the plan adds no correctness on the multi-step task, or if the one-step task turns out to need several steps. For the todo demo: task tools are on by default only for some models, so check the model and Claude Code version, and opt in with `allowed_tools`, `tools`, or `env={"CLAUDE_CODE_ENABLE_TODO_TOOLS": "1"}` (mistake 17). The absence of `TaskCreate` calls may mean the tools were off, not that the agent made no plan. (Lesson 3.9, mistakes 16 and 17.)

**14. (added 2026-11, deepening)** Two reasons: (1) the two figures come from different methods, tokens times a price table you maintain against the Agent SDK's client-side estimate, and mixing them hides which part of the gap is real; (2) the Agent SDK adds Claude Code's own prompt, tools and context handling, so the agent can look worse partly because of overhead and not because it is an agent. The three arms: (a) the workflow on the Client SDK, where one step is one API call; (b) an agent on the Client SDK, the 2.2 tool loop, as a like-for-like agent; (c) the agent on the Agent SDK. Cost: for arms 1 and 2, add up `usage` input and output tokens and multiply by the price table; for arm 3, use `total_cost_usd`. Label which figure is which, and call all of them estimates. (Lesson 3.10, mistake 19.)

**15. (added 2026-11, deepening)** (a) A `KeyError`: the cookbook-style lookup is a plain dictionary access with no default, so an invented label raises and the run stops. (b) Any four of: constrain the label to an enum in the structured output (`output_config.format`, or `messages.parse` with a Pydantic model whose field is a `Literal`); add an explicit `unsure` or `other` label; use `routes.get(key, default_route)`; send `unsure` and parse failures to the stronger model or ask a clarifying question; log route counts and spot-check by hand; test the cheap model as the router before trusting it. (c) Nothing: the page gives no low-confidence or fallback rule, so the fallback path is your own design choice. (Lesson 3.11 and 3.13, mistake 20.)

**16. (added 2026-11, deepening)** (a) The SDK retries timeouts twice by default, so three attempts: about 60 s plus backoff. (b) `APITimeoutError` first, because it is a subclass of `APIConnectionError`; if the parent is listed first, the timeout branch never runs. (c) No: a 429 from a tier spend cap has no `retry-after` header and keeps failing. (d) Only idempotent steps (running them twice does the same as running them once). A step with side effects needs an idempotency design first, for example a key that the receiving system honours. (e) An overall deadline around the whole workflow, such as `asyncio.wait_for`, because per-step retries multiply the wait; lowering `max_retries` for that step also helps. (Lesson 3.16, mistakes 23 to 25.)

**17. (added 2026-11, deepening)** (a) Per task, each arm's pass rate over its three runs; then the per-task difference between the arms; then the mean of those differences and its standard error (the standard deviation of the differences divided by the square root of the number of tasks). Also each arm's own pass rate with its standard error. (b) You subtract the two arms on the same task first and analyse the differences, instead of comparing two separate averages. The paper recommends the paired standard error "wherever practicable". (c) When the gap is within about two standard errors. That two-standard-errors rule is the content team's rule of thumb, not the paper's. With 10 tasks, a gap of a few points is very likely noise. Report the number of tasks and runs. (d) No: the 1,000-question figure depends on the paper's example parameters. Use the ideas (standard error, paired differences, report n), not the number. (Lesson 3.17, mistake 26.)

**18. (added 2026-11, deepening)** (a) `>=` treats a 2-2 tie as a yes, so a reply with no majority is released, which fails open, and the split is not recorded. (b) Use an odd number of voters, at least 3, so a yes/no tie cannot happen; require a strict majority of all voters; give no majority its own result (`no_majority`) that goes to a stronger model or a person; treat an unparsable vote as its own value, not as a yes or a no; keep the vote split as data. (c) Identical prompts at the same settings give correlated errors, so the votes are not independent. (d) Voting multiplies cost by the number of voters. (e) Little: the page says outputs are "aggregated programmatically" and gives one hint on combining votes, that the content-moderation example needs "different vote thresholds to balance false positives and negatives", so choose the threshold by which error costs more (a stricter threshold, for example 2 of 3 must flag, lowers false positives and raises false negatives; a looser one does the reverse; the numbers are content-team examples). It gives no tie-break rule and no fallback rule, so those are design choices. (Lesson 3.12, mistake 21.)

**19. (added 2026-11, deepening)** (a) Time to first token is the time from when the prompt was sent to when the model generates the first token of the response, which matters when you stream. Wall-clock time is the real time from the start to the end of the whole run. (b) Stream the step, and take the time from the request until the first text arrives from `text_stream`. That is time to first visible text. The first `content_block_delta` can be a thinking delta, so time to first event may be earlier; label which one you report. (c) Wall-clock from your own timer, and `n/a (not measured)` for time to first token: no such field was found for `query()`, and an unmeasured number must not appear in a table. (d) The pages read do not define how `duration_ms` and `duration_api_ms` differ, so do not interpret them. (Lesson 3.18, mistake 27.)

### Scoring

- 9 to 10: ready for 6.5.
- 7 to 8: re-read the sections for the questions you missed, then try the debug task again.
- 6 or below: redo the lab steps that match your misses before moving on.
- Questions 11 to 13 (added 2026-11): 3 of 3 means you are ready to use planning and reflection. 2 or fewer: redo lab steps 11 to 13 and lesson section 3.9.
- Questions 14 to 19 (added 2026-11, deepening): 5 or 6 of 6 means you are ready for the robust patterns. 4 or fewer: redo lab steps 14 to 18 and lesson sections 3.10 to 3.18.
