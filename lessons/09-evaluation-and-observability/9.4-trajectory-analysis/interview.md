# 9.4 Interview questions — trajectory analysis

Five questions, plus two added 2026-11 (questions 6 and 7) and four senior-level questions added 2026-11, deepening (questions 8 to 11). Each has notes on what a strong answer contains and a common weak answer. Practise answering out loud in about two minutes each. Use examples from your own lab and exercise runs.

---

## 1. "Your agent passes 70% of its tasks. How do you find out why the other 30% fail?"

**Strong answer contains**
- Start from recorded trajectories, one file per trial, from the evaluation harness. A score cannot say why.
- Read a set of the failing and the most expensive runs by hand (at least 10), and write an open-ended note for each.
- Give each run one failure category, count the categories, and pick the largest.
- Find the earliest step where the run went off course, not just the last step.
- Say that the pass criteria come first: without outcome checks you cannot say what "wrong" means.
- Mention checking that failures are fair, since a 0% pass rate is often a broken task or grader.

**Common weak answer.** "I would look at the error messages and tune the prompt." No recording, no counting, no earliest step, and no way to know whether the change helped.

---

## 2. "What is the difference between a wasteful path and a wrong path, and how do you detect each?"

**Strong answer contains**
- Wasteful: acceptable result, but more steps, tokens or time than needed. Wrong: fails the pass criteria.
- Wasteful rules defined before reading, and checkable by code: same tool with same input twice in a row, a retry with identical input after an error, a run above a step budget (for example twice the median of passed runs), a result never used.
- Say the unused-result rule needs a human reader, and the budget needs many runs.
- Wrong paths are defined against the pass criteria. Walk back to the earliest bad step.
- Say these definitions are team practice, not an official standard.

**Common weak answer.** "A wasteful path is one that feels too long." The rules change from reader to reader, and nothing can be counted.

---

## 3. "Anthropic says to grade the output, not the path. Why record trajectories at all?"

**Strong answer contains**
- The outcome grader decides pass or fail. The trajectory explains failure and exposes cost that a pass hides (a run that passes in 19 steps instead of 4).
- Path rules are used to find things to investigate. A strict path check fails valid routes the designer did not expect.
- A concrete example: a repeated identical call as a finding, and what could go wrong as a gate (a valid retry after a transient failure fails the harness).
- Trajectory metrics such as turns, tool calls and tokens are legitimate numbers to track, separately from pass or fail.

**Common weak answer.** Either "path does not matter, only the answer" (ignores cost and explanation) or "the agent must always follow the same sequence" (brittle, fails good runs).

---

## 4. "You fixed a wasteful behaviour. How do you prove it worked?"

**Strong answer contains**
- Same task set, same repeat count, before and after, through the harness. One run against one run proves little.
- Change one thing at a time, the largest category first.
- Report all measures: accuracy, reliability (`pass^k` if users need it to work every time), latency, cost, tokens and steps per run.
- Report bad news honestly: a fix that saves steps but breaks tasks is not a fix.
- Treat `total_cost_usd` as an estimate, and compare tokens and steps as well. Handle `None` as unknown.
- Mention leftovers: say which category is next.

**Common weak answer.** "It took 12 steps before and 7 now." One run each, steps only, no accuracy check, no spread.

---

## 5. "What are the risks of recording agent trajectories, and how do you reduce them?"

**Strong answer contains**
- Trajectories can hold prompts, file contents, command output and secrets. They are sensitive data.
- Reduce: store truncated results, redact before truncating, keep files out of version control, store only metrics when you may not store content.
- For OpenTelemetry traces, leave the content-logging variables (`OTEL_LOG_TOOL_DETAILS`, `OTEL_LOG_TOOL_CONTENT`) unset unless the pipeline is approved.
- Cost risk of recording: set `max_turns` and `max_budget_usd`, because both default to no limit.
- Robustness: wrap the stream in `try` / `except` so the runs that hit a limit are still recorded.
- Mention the SDK is a 0.x package and fields may change, so pin the version.

**Common weak answer.** "Just log everything to a file so nothing is missed." No redaction, no limits, files in the repository.

---

## 6. "How would you test whether your agent picks the right tool?" (added 2026-11)

**Strong answer contains**
- Build a small labelled set: a request, the expected tool and the expected key arguments. Include negative cases where no tool, or a different tool, is right, to catch overtriggering and undertriggering.
- Run the agent and compare its tool choice with the expected name using plain code. This is free and more exact than an LLM judge when you have ground truth. Use a judge only when you have no expected answer, and check it against hand-labelled cases.
- Report two numbers: selection (the right tool) and invocation (the right arguments, counted only where the tool was right). Say why: one fixes tool descriptions, the other fixes argument handling.
- Add narrow tool-call rules to the trajectory (required, forbidden, argument limit). Do not require a fixed sequence, because a valid alternative route would fail.
- Review misses by hand before calling them errors, and turn a real failure into a permanent code check.
- Say this is Emerging practice, the library APIs differ by vendor, and plain Python over your own recorded files is enough.

**Common weak answer.** "I check the final answer is correct." A wrong tool that still reaches the right answer is invisible, there are no negative cases, and nothing says whether the fault is selection or arguments.

---

## 7. "How do you evaluate an agent over a multi-turn conversation?" (added 2026-11)

**Strong answer contains**
- The session is the unit the user experiences. Score each turn (tool-call rules, context retention, goal drift) and the session (outcome from a state check, turns to resolution, total calls).
- Start with scripted user turns so runs are comparable. Add a simulated user (a second model) later with fixed persona text, and say it adds cost and variance.
- Success can have several parts, such as a state check for "resolved" and a rubric for tone, with partial credit.
- Conversations vary between runs, so repeat them and report pass^k, not one pass.
- Use an LLM judge only for what code cannot decide. Calibrate it against human labels and give it an "Unknown" option.
- Keep a turn limit, and watch the cost of judge calls and simulated users.

**Common weak answer.** "I run the whole chat and check the last message." It misses a lost goal in the middle, a wasteful turn, and a result that passes once and fails the next time.

---

## 8. "Your product is a lead agent with subagents. The traces look short and every task passes, but the bill is high. How do you investigate and what do you instrument?" (added 2026-11, deepening, senior)

**Strong answer contains**
- Subagent context is isolated: intermediate tool calls and results stay inside the subagent, and only its final message returns to the parent. A parent-only trajectory therefore looks cheap while the tree is not.
- Record the messages that carry `parent_tool_use_id`, detect spawns through the `Agent` tool and match both `"Agent"` and `"Task"` (older versions and the init tools list use `Task`), keep a map from the spawn block's id to `subagent_type`, and tag every step with its owner. Write `unknown` when nothing matches instead of guessing.
- Be honest about what the docs do not say: the match of `parent_tool_use_id` to the spawn block's `id` is a reading to confirm on a real run. `agent_id` exists in the TypeScript SDK only. Stream events cover the main session only, so attribute output through complete messages.
- Cost: `ResultMessage.usage` covers the top-level loop only, `total_cost_usd` includes subagents, and `model_usage` is the whole-tree view, but it is a map of model name to per-model tokens and cost, so it splits by model, not by agent. A per-agent token split is not documented: count steps per owner and report tokens as parent-only versus whole tree. Report the parent-only and whole-tree totals side by side. Treat the cost as a client-side estimate.
- Read the delegation prompt in each spawn call. A vague prompt is a likely root cause (team view). Look for caps and partial results: the spawn depth and concurrency limits, `Budget limit reached`, and subagent output marked partial after `maxTurns`.
- Close the loop: count steps, repeats and errors per owner, fix the biggest, and prove it with the same tasks and repeat count.

**Common weak answer.** "Switch the subagents to a cheaper model." No attribution, no whole-tree accounting, and no evidence about which subagent or which prompt is wasteful.

---

## 9. "You want an LLM judge to grade whole trajectories in CI. How do you decide whether to trust it?" (added 2026-11, deepening, senior)

**Strong answer contains**
- Say first what code can decide (required call, forbidden call, limits, step budget). Use a judge only for the rest, such as "did the agent stay on the user's goal".
- One rubric dimension per judge, an `unknown` option, and a request for reasoning and the earliest bad step. No official page gives a trajectory-judge recipe, so say the design is team practice built on general LLM-judge guidance.
- Calibrate against human labels. Define TPR (share of real failures the judge catches) and TNR (share of good runs it passes). Overall accuracy hides a lenient judge: with 3 failures in 10, an always-pass judge is 70% accurate and has TPR 0.
- Data: a held-out test set that you do not tune on, at least 50 passing and 50 failing examples when debugging a judge, 100 to 200 labelled examples per failure mode, and a split such as 10 to 20% train, 40 to 45% dev and 40 to 45% test (Hamel Husain's figures). Count `unknown` separately.
- Trust it only on a dimension where both rates are high, and re-measure when the model, the prompt or the agent changes (drift). The cut-off you choose is your own.
- Treat the judge's "failing step" as a hint. The Who&When paper reports 14.2% accuracy at pinpointing failure steps for its best method, with only the abstract read, and some methods below random.
- Cost and security: a judge call per trajectory adds tokens, and trajectories can hold secrets, so redact before sending.

**Common weak answer.** "I read a few judge outputs and they looked right," or "it agrees with humans 85% of the time." No held-out set, no TPR or TNR, no `unknown`, and a step number taken as proof.

---

## 10. "Design the evaluation of a multi-turn support agent, including a simulated user, and show that a fix helped when you only have 8 tasks." (added 2026-11, deepening, senior)

**Strong answer contains**
- Grade the session, not only the last turn: per-turn rules (required call, limit, argument), and a session outcome from a state check, as in tau-bench, which compares the database state at the end with a goal state. Success can have several parts, such as a state check and a tone rubric, with partial credit.
- Scripted user turns first, so runs are comparable. A simulated user is an LLM with a fixed scenario prompt and the running transcript (the tau-bench design). Fix the scenario (goal, facts, stop rule), use low randomness, a hard cap on user turns and a stop token, and log its messages with a role tag so a simulator mistake can be told from an agent mistake. N-1 testing from real prefixes is an alternative. Say a simulated user costs a second model call per turn and adds variance.
- Drive it with one `ClaudeSDKClient` session, drain each `receive_response()` to its `ResultMessage` without `break`, and record one result per turn. Say what the cost-tracking page documents for streaming input mode: `total_cost_usd` and `model_usage` are running totals (read the latest, do not sum) and `usage` covers only that turn and only the main loop. Say what is unverified: whether a `ClaudeSDKClient` session counts as that mode, and what `num_turns` does. Confirm both on a small run.
- Repeat the conversations and report pass^k, since they vary.
- The proof with 8 tasks: same tasks and same repeat count K before and after, average over the K trials of each task, take the paired difference over tasks, and report the mean change with a 95% interval (standard error of the paired differences, times 1.96). If the interval contains 0, say the change is not shown. Pooling all trials as independent is the trap. State that 8 tasks is small and that the error-bars paper's 1,000-question advice is for new benchmarks.
- Treat the simulator and any judge as things to validate, and cap spend.

**Common weak answer.** "Run it once before and after: accuracy went from 60 to 75." One run per side, no interval, a mean taken as a result, and no plan for the simulated user's variance or cost.

---

## 11. "You have 5,000 production traces and a vague feeling that the agent is flaky. How do you work out what to fix?" (added 2026-11, deepening, senior)

**Strong answer contains**
- Open coding first: read and write open-ended notes on at least about 30 traces yourself, starting from a diverse pool of roughly 100 (the agent can cluster and pick a diverse sample).
- Annotate the first upstream failure of each trace, since later failures often cascade from it. Do not label the last symptom.
- Axial coding: group the notes into a failure taxonomy and count failures per category. An LLM can help with this step. Keep reading until new traces stop revealing new failure modes ("theoretical saturation").
- Scale: have an LLM propose tags on a sample, merge them by hand into a taxonomy, run the tagger over everything, spot-check about 20 tagged traces by hand, and re-count after each fix. If the agent has named stages, build a transition matrix (rows last good stage, columns first failed stage) to find hotspots.
- Turn each confirmed failure into a code check or a dataset item so it stays fixed. Fix the largest category first, one change at a time, and prove it with a before-and-after comparison with an interval.
- Be honest about gaps: clustering traces with embeddings was not verified from an official source, and an LLM's guess at the failing step is weak evidence. Traces hold sensitive data, so redact.

**Common weak answer.** "Run the traces through an LLM and ask it what is wrong, then fix the top issue." No human reading, no taxonomy, no first-failure rule, no spot-check and no measured result.
