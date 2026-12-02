# 9.4 Quiz — trajectory analysis

10 questions, easy to hard, plus 3 added 2026-11 (questions 11 to 13) and 5 added 2026-11, deepening (questions 14 to 18), all before the answers. Answer on paper first, then check the end of the file. Use only what `lesson.md` taught.

**1.** In your own words, what is the difference between a trajectory and an outcome?

**2.** In this lesson, what is a "turn" and what is a "step"? Can one turn contain several steps?

**3.** Which field of a `ToolResultBlock` lets you pair it with the `ToolUseBlock` that caused it, and which field of the call does it match?

**4.** A run ends with `ResultMessage.subtype` equal to `error_max_turns`. What else happens to a single-shot `query()` after it yields that result, and what must your recorder do about it?

**5.** Your recorder redacts secrets with a pattern and also keeps only the first 300 characters of each result. In which order should you do these two things, and why?

**6.** Five passed runs took 3, 3, 4, 5 and 5 steps. You set the step budget at twice the median of passed runs. What is the budget, and is a run of 8 steps over it?

**7.** `total_cost_usd` is `None` for one run in a batch of ten. Your report shows a mean cost over ten runs, with that one counted as 0. What is wrong with that, and what should the report do?

**8.** You labelled 20 failing runs: 9 "repeated search", 6 "blind retry", 3 "wrong tool", 2 "other". Which do you fix first, and why do you change only that one thing before rerunning?

**9.** A teammate wants any run that repeats a tool call to fail the 9.3 harness. Give the lesson's reason this is risky, and say what to do with the rule instead.

**10.** A multi-agent Project 1 run reports `usage.input_tokens` that looks too low next to `total_cost_usd`. Name the likely cause and the field that fixes it. Separately, per-step usage from parallel tool calls in one turn gives a total far above the result message total. What causes that and how do you avoid it?

---

## Added questions (added 2026-11)

**11.** (Tool-call and router evals.) Request: "Reply to ticket T-4 saying thanks". The right tool is `post_reply` with `id` `T-4`. Run A calls `lookup_ticket` with `id` `T-4`. Run B calls `post_reply` with `id` `T-4-X`. Name the kind of error in each run, and say how a router eval should count each in its two numbers.

**12.** (Router test set.) Your router test set has 10 rows. In every row the right answer is some tool, and the agent scores 10 of 10. Say what is missing from the set and what bug it cannot find. Then name one limit of scoring only the first call of a trial.

**13.** (Multi-turn evals.) A scripted 4-turn conversation ends with the right outcome in your state check. Reading it, you see that in turn 3 the agent forgot which ticket the user meant and re-asked, and a tool was called three times in turn 4. Name the two kinds of score you need so these show up, why you script the user turns before trying a simulated user, and what you do before trusting an LLM judge's "goal met" score.

---

## Added questions (added 2026-11, deepening)

**14.** (Subagent attribution.) Project 1 has a lead agent and subagents. The parent-only trajectory has 4 steps and no repeated calls, but `total_cost_usd` is high. Which message field tells you whose step a message is, what value means the main agent, and which tool names must your spawn detection match? Which part of your owner rule is the content team's reading and not stated by the docs, and what does the recorder write when no spawn matches?

**15.** (Multi-turn driving.) You want to run a 4-turn conversation with the Agent SDK. Say why you use `ClaudeSDKClient` and not four `query()` calls, what you must not do inside the `receive_response()` loop, and which `ResultMessage` cost fields does the cost-tracking page call running totals (so you read the latest value and do not sum them) and which one covers only a single turn? What is still unverified for a `ClaudeSDKClient` session, and how would you check it?

**16.** (Calibration.) People label 8 trajectories as failures and 12 as passes for one dimension. The judge calls 6 of the failures `fail`, 1 `pass` and 1 `unknown`. It calls 9 of the passes `pass`, 2 `fail` and 1 `unknown`. Compute TPR, TNR and the number of `unknown` answers. A second judge always says `pass`; on a set where people found 3 failures in 10, what is its accuracy and what is its TPR? What does this say about reporting accuracy alone?

**17.** (Error bars.) After a fix, the per-task changes in pass rate (after minus before, each task already averaged over its repeats) are 0.25, 0, 0.5, 0, 0.25 and -0.25. Compute the mean change, the standard error and the 95% interval. What do you report? Why do you average over the repeats of each task first?

**18.** (First failures.) Of 9 failing runs, 5 first went wrong when calling `lookup_ticket`, 2 at `list_tickets` and 2 at `post_reply`. But 8 of the 9 runs ended after a `post_reply` call. Which tool do you investigate first and why? A teammate offers to ask an LLM to name the failing step of every run. What do you tell them?

---

## Answers

**1.** The trajectory is the complete record of one trial: every tool call, its input, its result, in order. The outcome is the final state of the environment, such as a row existing in a database, not what the agent says it did. The outcome tells you whether the result was right. The trajectory tells you how it got there.

**2.** A turn is one pass through the agent loop: one for each pass with tool calls, plus one for the final text-only response. A step is this lesson's word for one tool call. Yes, one turn can hold several steps when the agent asks for several tools at once.

**3.** `ToolResultBlock.tool_use_id` matches `ToolUseBlock.id`.

**4.** The `query()` raises an error containing the failure text (for example "Reached maximum number of turns") after the result is yielded. The recorder must wrap the loop in `try` / `except` and write the error as its own line. The summary line is already written by then. These are the runs you most need.

**5.** Redact first, then truncate. If you truncate first, a secret cut in half may no longer match the pattern and would be saved. (Better still, store less.)

**6.** The median of 3, 3, 4, 5, 5 is 4, so the budget is 8. A run of 8 steps is not over the budget. Over means more than 8 steps, so 9 would be over.

**7.** `None` means unknown, not zero. Counting it as 0 pulls the mean down and the dollars look better than they are. The report should leave unknown values out of the mean, divide by the number of known values, and print how many were left out. Also remember `total_cost_usd` is a client-side estimate, so report tokens and steps next to it.

**8.** Fix "repeated search" first, because it is the largest (9 of 20). Change one thing so that if the numbers move, you know which change moved them. Then rerun the same task set with the same repeat count. Next cycle, take "blind retry".

**9.** Anthropic's article says it is often better to grade what the agent produced than the path it took. An agent may find a valid route you did not expect, and a strict path check fails good runs. Keep the rule as a finding to investigate. Use the outcome grader for pass or fail.

**10.** `usage` covers only the top-level loop and excludes subagent tokens. Use `model_usage` for whole-tree accounting, since `total_cost_usd` includes subagents. Note that `model_usage` is a map of model name to per-model tokens and cost, so it splits by model, not by agent. For the second case, parallel tool calls in one turn share the same `message_id` and report identical usage, so counting each one double counts. Deduplicate by `message_id`, and read output tokens from the result message because per-step `output_tokens` is a placeholder.

### Answers to the added questions (added 2026-11)

**11.** Run A is a selection error: the agent chose the wrong tool, even though the `id` is right. The router eval counts it as wrong in the selection number and does not score its arguments at all. Run B is an invocation error: the tool is right and an argument is wrong. It counts as correct in the selection number and wrong in the argument number. Reporting two numbers shows whether to fix a tool description (selection) or the argument rules or the prompt (arguments). Counting arguments for Run A would count one mistake twice.

**12.** The set has no negative cases, where no tool or a different tool is right. Overtriggering, an agent that calls a tool when it should not, cannot show up, and Anthropic says to test both the cases where a behaviour should occur and where it should not. A limit of first-call scoring: a router that picks right first and wrong later is not caught, and a valid route that starts with a different tool is marked a miss. Use tool-call rules for the rest of the calls, and read the misses by hand.

**13.** You need per-turn checks (for example a required call, a limit, or an argument rule in each turn) and a session score (outcome from a state check, number of turns, total calls). The forgotten ticket is context retention or goal drift, and the triple call is a per-turn budget breach. Both are invisible if you score only the outcome or only the last turn. You script the user turns first so runs are comparable. A simulated user is a second model, so it adds cost and variance, and you cannot tell whether the agent or the simulated user changed. Before trusting a judge you hand-label a few conversations, compare the judge to them, and give it an "Unknown" answer.

### Answers to the added questions (added 2026-11, deepening)

**14.** `parent_tool_use_id` on `AssistantMessage` and `UserMessage`. `None` means the main agent. Match both `"Agent"` and `"Task"`: the tool is `"Agent"` in `tool_use` blocks now, `"Task"` before Claude Code v2.1.63 and in the `system:init` tools list. The content team's reading, not stated by the docs, is that `parent_tool_use_id` equals the `id` of the spawn block. The docs say only that the field is present on messages inside a subagent. So check it on one real run. When no spawn matches, the recorder writes `"unknown"` and flags the run for a hand check. The parent-only view hides every subagent step, which is why the cost looks too high for the 4 steps you see. Also use `model_usage`, not `usage`, for whole-tree tokens. It is keyed by model name, not by agent, so it does not give per-subagent tokens (two subagents on one model cannot be separated). Count steps per owner from `parent_tool_use_id`, and report tokens as parent-only versus whole tree. A spawn with no `subagent_type` is the built-in `general-purpose` subagent, so the owner name is not `None`.

**15.** `query()` creates a new session by default, so each call starts with no memory of the last. `ClaudeSDKClient` reuses one session across exchanges, so later turns see earlier context. Do not use `break` inside the `receive_response()` loop: the docs warn it can cause asyncio cleanup problems. Let it drain to the `ResultMessage`. For cost, the cost-tracking page (streaming input mode, where one call carries several user turns and each turn emits its own result) says `total_cost_usd` and `model_usage` carry the running total for the whole call so far, so read the latest result and do not sum across results. `usage` covers only that turn, and only the main loop. Still unverified: whether a `ClaudeSDKClient` session is the "streaming input mode" the page describes (the page that defines it was not opened), and what `num_turns` does (the page does not mention it). Check: run a large first turn and a tiny second turn and compare. If the second `total_cost_usd` is the same or larger, it behaves as a running total. If it is much smaller, the page's description does not apply to your session, so do not rely on it. Write down what `num_turns` did. A third turn settles doubt.

**16.** TPR is 6 of 8 = 0.75. TNR is 9 of 12 = 0.75. `unknown` answers: 2 (one on a failure, one on a pass). The `unknown` on a failure counts as not caught, and the `unknown` on a pass counts as not passed. The always-`pass` judge is right on the 7 passes and wrong on the 3 failures, so its accuracy is 0.70 and its TPR is 0.0. Accuracy alone would call it decent while it catches no failure. Report TPR and TNR, count `unknown` separately, and keep a held-out set (Hamel suggests at least 50 passes and 50 failures when debugging a judge).

**17.** The mean is 0.75 / 6 = 0.125. The deviations are 0.125, -0.125, 0.375, -0.125, 0.125 and -0.375. The sum of their squares is 0.34375, the variance is 0.34375 / 5 = 0.06875, and the standard error is the square root of 0.06875 / 6, which is about 0.107. The interval is 0.125 plus or minus 1.96 x 0.107 = 0.21, so about -0.08 to +0.33. It contains 0, so report "the change is not shown", with the mean and the interval. You average over each task's repeats first because the paper says "computing a pooled standard error across all KN answers will be inconsistent". Averaging first is the content team's suggested handling, not a quoted instruction. (The paper's clustered standard error is for questions that come in related groups, a different case.) The interval is also rough with 6 tasks, and you say so.

**18.** Investigate `lookup_ticket` first. Errors compound, so the first upstream failure is the better place to start (Hamel's heuristic), and, in the FAQ's words, "Downstream failures often cascade from the first issue". The 8 of 9 runs ending on `post_reply` shows only where the runs stopped, not where they went wrong. Counting by last tool would point you at the wrong fix (mistake 27). Tell the teammate an LLM's pick of the failing step is a hint, not evidence: the Who&When paper reports 14.2% accuracy at pinpointing failure steps for its best method (only the abstract was read), and some methods did worse than random. Check a sample against human labels before you count it.
