# Lab 9 rubric: grade your own work

Use this after you finish the milestones and before you read `solution.md`. Mark each line yes or no. Be strict. For every "no", write one sentence on what you would change.

Sources for the standards: the lesson files of topics 9.1 to 9.5 under `lessons/09-evaluation-and-observability/`.

## Must-have

You need every line here. One "no" means the lab is not finished.

Task set (9.1)

- [ ] 8 tasks, each with an input, written pass criteria and an outcome check.
- [ ] Criteria were written before the agent ran.
- [ ] Both directions are covered: tasks that need a tool call and tasks that must not get one.
- [ ] At least one missing-input task, one ambiguous task and one task with a failing tool.
- [ ] Each ambiguous task has its decision written down.
- [ ] Each task has a reference reply, and the code grader accepts it.
- [ ] The set was frozen before tuning. Model alias, judge model, limits, trials, date and SDK version are in a header.

Graders (9.2)

- [ ] You labelled the 20 items by hand before any grader ran.
- [ ] A code grader and a model judge both grade the same items.
- [ ] The judge has a rubric, an "unknown" way out and a strict parse. An unreadable reply is never a pass.
- [ ] Report has raw agreement as counts, kappa, a list of every disagreement, the unknown and unparseable count, and the judge's self-agreement.
- [ ] You read every disagreement and wrote its cause.
- [ ] You tuned on part of the items and re-checked on held-out items.

Harness (9.3)

- [ ] Trials run in a fresh folder each.
- [ ] A failed or limit-hit run is a recorded failed trial, not a crash and not dropped.
- [ ] `subtype` is checked before `result` is read.
- [ ] Per-run limits and a total-budget guard are set.
- [ ] An unknown cost is reported as unknown and is never counted as zero.
- [ ] The report prints accuracy, reliability, latency (median and p95) and cost, with a count beside every rate.
- [ ] Results are saved to a file under a run name.

Trajectories (9.4)

- [ ] Wasteful-path rules were written before reading.
- [ ] At least 10 runs were read (or all that exist, and you said so), each with one failure category, and the counts add up.
- [ ] Exactly one change was made. The same tasks, trials and graders were rerun.
- [ ] A before and after table covers accuracy, reliability, latency, cost estimate, tokens and steps.
- [ ] The router check reports selection and arguments as two numbers, with a no-tool case.

Traces (9.5)

- [ ] A parent span with a `request.id` was open when the agent was called, and a log line carries the same ID.
- [ ] The planted failure was followed from request ID to cause, naming spans and attributes.
- [ ] The write-up says what the trace could not show and what you could not confirm.
- [ ] No content flag was left on, and no `console` exporter was used.

Report

- [ ] One page with all eight sections from milestone 6.
- [ ] No secret, no real data and no trajectory file in the report or in a repository.

## Quality

These show how well you did the job. Count your yeses.

- [ ] Your criteria pass the two-experts test. A reader who did not write them reaches the same verdicts.
- [ ] You can say which part of a failure came from the agent, which from the task and which from a grader.
- [ ] You compared your hand grades with the harness grades before you scaled.
- [ ] Your trust statement says which grader you trust for what, with the number or the reading that supports it.
- [ ] You chose the fix from the largest category, not from a hunch.
- [ ] Your claims match the sample size. You wrote "X of 24", and you said what 3 trials per task cannot show.
- [ ] You compared tokens and steps, not only the dollar estimate. You said the estimate is not billing data.
- [ ] Your report names what a framework would add and what it would cost, and when you would not switch.
- [ ] Your hand-mapping of SDK spans to GenAI names says it is your own conclusion.
- [ ] Your code is small and each function does one job. The harness knows nothing about the agent except `run_agent`.

Score yourself: all must-haves and at least 8 of 10 quality items is a strong result. Fewer than 6 quality items means go back to the milestones with the most "no" answers.

## Gaps to look for

### Architecture

- The harness reaches inside the agent, for example it builds `ClaudeAgentOptions` in the loop or the report. The agent should sit behind one door. (9.3 lesson, mistake 12.)
- The agent under test differs from the agent you would ship. (9.3 lesson, mistake 11.)
- One grader judges everything. Category and reason should be graded apart.
- Tool-call rules are used as pass or fail on a fixed path. They should only point you at things to read. (9.4 lesson, 3.8.)
- Results exist only in memory. Nothing was saved, so nothing can be compared.
- The before and after runs differ in more than one thing, such as tasks, graders or trials.
- There is no negative case in the router check, so overtriggering is never tested. (9.4 lesson, mistake 17.)
- Trace and trajectory are mixed up. A trace shows where and when. A trajectory file shows what was called and returned. You need to know which one answered which question.

### Code

- `result` is read without checking `subtype`.
- A failed run crashes the harness, or is left out of the totals.
- `total_cost_usd` is `None` and the code adds zero.
- The judge parse uses `"pass" in text`, which also matches "this does not pass". It should compare against exact allowed labels.
- Lists of labels, items and verdicts are in different orders, so kappa compares the wrong pairs.
- The exact-match grader does not normalise case and spaces, so `Billing` fails against `billing`.
- The percentile line is wrong, or the report prints a mean only.
- A 0 of 3 task is blamed on the agent without reading the grader or the transcripts. (9.3 lesson, mistake 7.)
- The recorder has no `try` / `except`, so the run that hit `max_turns` leaves no file. (9.4 lesson, mistake 10.)
- The recorder double counts tokens by summing parallel calls that share a `message_id`. (9.4 lesson, mistake 7.)
- The tool name in the rules does not match the name in the recorded file, so every "required call" fails.

### Security

- A key or token appears in a file, a log line, a report or a shell history you share. Keys belong in environment variables only.
- Trajectory or results files are in a repository. They can hold prompts and tool output. (9.4 lesson, section 6.)
- Content flags such as `OTEL_LOG_TOOL_DETAILS`, `OTEL_LOG_TOOL_CONTENT`, `OTEL_LOG_USER_PROMPTS` or `OTEL_LOG_RAW_API_BODIES` are left on. Use synthetic data only when you turn one on, and turn it off after.
- The `console` exporter is set in the SDK env. It writes to standard output, which the SDK uses as its message channel. (9.5 lesson, mistake 1.)
- The judge reads untrusted text and was never tested with an item that tries to steer it. (9.2 lesson, section 6.)
- Telemetry settings were put in `.claude/settings.json`, where exporter variables are ignored. (9.5 lesson, mistake 5.)
- Real customer data was used as a task. Everything must be synthetic.
- A temporary folder was described as a sandbox. It is not one. (9.3 lesson, prototype limits.)

### Performance

- No limits on a run that repeats the agent many times. Both `max_turns` and `max_budget_usd` default to none.
- No total-budget guard, or the guard treats unknown cost as free.
- The judge model is larger than it needs to be, and nobody measured whether a cheaper one agrees with your labels. (9.2 lesson, section 6.)
- The judge ran on every trial of every task again and again with no reason. Cost is tasks x trials x cost per trial.
- A large tool result feeds every later turn, and the review only looked at the 300-character copy in the file. Check input tokens per run. (9.4 lesson, 3.6.)
- The fix was judged by one cheap-looking number such as steps, while accuracy or cost got worse.
- A change was raised as "faster" from one run before and one run after. (9.4 lesson, mistake 5.)
- Export interval left at the default, so a short traced script loses its spans. (9.5 lesson, mistake 4.)
