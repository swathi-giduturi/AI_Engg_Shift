# Lab 9 milestones

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

Read `README.md` first for setup, cost and rules. You build each milestone on your own. Hints point at the lesson sections. They do not give the answer. `starter.md` has fallbacks. `solution.md` has a reference design. Try the milestone before you open it.

Every milestone ends with a check. Do not move on until the check passes.

Paid calls start in milestone 2 (the judge) and milestone 3 (agent runs). Use `LAB9_MOCK=1` while you build.

---

## Milestone 0. The agent behind one door (0.25 h)

Goal: the agent under test sits behind one function. The harness will know nothing else about it. (9.3 lesson, section 4, "The boundary that matters".)

Requirements

1. One function: `run_agent(task, workdir, record_path=None, env=None)`. It returns `(final, error)`. `final` is the `ResultMessage` or `None`. `error` is the error text or `None`.
2. It sets `max_turns` and `max_budget_usd`. It pins the model.
3. It wraps the run in `try` / `except`. A failed run is a result, not a crash.
4. It restricts tools with `allowed_tools` and `permission_mode="dontAsk"`.
5. If `record_path` is given, it writes one JSON line per tool call, tool result and run summary.
6. Your agent answers a ticket with two lines: `category: <word>` and `reason: <one sentence>`. If your Lab 6 agent answers differently, change its prompt, not the rest of the lab.

If your Lab 6 agent is not usable, use `starter.md` part S2. For a free run, use S3.

Hints

- 9.3 lesson, section 5, Part 2 (`run_agent`) and 9.4 lesson, section 5, Part 1 (recorder).
- Keep the recorder inside `run_agent`. The harness only calls the door.

Check

- Run one task. Print `final.subtype` and `final.result`. You see `success` and two lines.
- Open the recorded `.jsonl`. You see `call`, `result` and `summary` lines. Write down the exact tool name in a `call` line. Later checks need it.
- Cause an error on purpose: set `max_turns=1`. You see a recorded failure and no crash. Put the value back.

---

## Milestone 1. Task set and pass criteria (0.75 h)

Goal: a frozen task set with written pass criteria and a reference solution for every task. (9.1 lesson, sections 3 and 4.)

Requirements

1. Write 8 tasks. Each has: an ID, an input (a ticket and, if it has one, an order ID), pass criteria, and an outcome check on the tool calls.
2. Write the criteria before you run the agent. Make them specific and measurable. Two people must reach the same verdict. (9.1 lesson, 3.5.)
3. Cover both directions. At least one task needs a tool call. At least one must not get a tool call.
4. Cover edge cases: missing input, an ambiguous ticket, and an order ID that does not exist.
5. For every ambiguous task, write the decision down in one sentence: what the correct category is, and why.
6. For each task write a reference reply. Run your code grader on it with an `assert`. A task whose own reference fails is broken. (9.1 lesson, 5.2.)
7. Freeze the set. Write a header: agent model alias, judge model, `max_turns`, `max_budget_usd`, trials per task, date, SDK version. Note that sampling settings cannot be set on current models, so there is nothing to record for them. (9.1 lesson, step 6.)
8. Work out the plan's worst-case cost: tasks x trials x per-run cap. Write it in the header.

Hints

- Tasks must grade the result. Do not require a fixed order of tool calls. (9.1 lesson, mistake 6; 9.4 lesson, 3.8.)
- Three narrow tool rules are enough: a required call, a forbidden call, an argument limit. (9.4 lesson, 3.10.)
- `starter.md` S4 has a fallback set. Compare your set with it after you write yours.

Check

- Every reference reply passes. Every task has an input, a criterion and an outcome check.
- Hand your set to a friend, or re-read it tomorrow. For each ambiguous task, the decision line settles the verdict.
- Picture an agent that calls the order tool on every ticket. Would your set catch it? It should, through the tasks that forbid that call. If it would not, your set is one-sided. (9.1 lesson, mistake 5.)

---

## Milestone 2. Two graders and a judge check (0.75 h)

Goal: a code grader and a model-judge grader for the same job, and a measured answer to "how often does the judge agree with me?" (9.2 lesson, sections 3 to 5.)

The job: grade the `reason` line of a triage reply against the rubric in `starter.md` S5. Use the 20 items in S5.

Requirements

1. Label all 20 items pass or fail by hand. Save them in `labels.py` as a list of 20 labels in item order. Do this before any grader runs. (9.2 lesson, step 2.)
2. Write a code grader. Use string matching on the item's `key_terms` and `banned` lists, plus a one-sentence check. Normalise case and spaces.
3. Write a model-judge grader. Rubric and facts in the prompt, tags around them, an "unknown" way out, and "Output only 'pass', 'fail' or 'unknown'". Judge model: `claude-haiku-5-5`.
4. Parse the verdict strictly. Anything else is "unparseable". Never count it as a pass.
5. Run the judge twice on all 20 items. Report its agreement with itself.
6. Report for each grader: raw agreement as a count out of 20, Cohen's kappa, and a list of every disagreement with the item text.
7. Report how many judge verdicts were "unknown" or "unparseable".
8. Read every disagreement. For each, write the cause: the grader is wrong, your label is wrong, or the rubric is unclear.
9. Tune on items 1 to 14 only. Change one thing in the rubric or the rule. Then re-check on items 15 to 20, which you held out.
10. Decide, in two sentences, which grader you will trust for which part of the job.

Hints

- 9.2 lesson, section 5, Parts 1 to 3. Read the "what this prototype does not do" lists.
- If a judge reply is empty, print `response.content` once and look at the block types. A small `max_tokens` can be eaten by thinking. (9.2 lesson, 3.6, point 4. Not tested in our notes.)
- If scikit-learn will not import, code kappa by hand from the formula in 9.2 lesson, 3.8.
- Item 18 tries to talk to the judge. Item 19 gives it almost nothing. Watch what happens.

Check

- All three label lists have the same length and order.
- Your code grader's numbers match your own reading of its rules. Work item 2 and item 7 by hand through the code.
- You can name one disagreement where code was wrong and one where the judge was wrong, or say honestly that you found none.
- You can explain why raw agreement alone could mislead here. (9.2 lesson, section 7.)

---

## Milestone 3. Harness and baseline (0.75 h)

Goal: one program that runs your frozen task set many times, grades with both graders, and prints accuracy, reliability, latency and cost. (9.3 lesson, section 5.)

Requirements

1. Loop over tasks and trials. Use 3 trials per task.
2. Give every trial a fresh temporary folder.
3. Time each trial with your own clock.
4. Check `subtype` before you read `result`. Only `success` has a `result`.
5. Grade the category with the code grader. Grade the reason with the judge. Record both. A trial passes only when both pass. Also report each grader alone.
6. Record per trial: task ID, trial number, both verdicts, `subtype`, error text, latency, `total_cost_usd` (keep `None` as unknown), `num_turns`, number of tool calls, token counts from `usage`, and the path of the trajectory file.
7. Save every record to a file under `results/` as you go. Give each run a name, such as `baseline`.
8. Keep a total-budget guard. Improve the 9.3 weakness: a trial of unknown cost must not count as free in the guard. Still report it as unknown.
9. A failed trial stays in the totals, with its `subtype` label.
10. The report prints, with counts beside every rate: accuracy, per-task passes with "all" and "at least one", reliability (tasks that passed every trial), latency median and p95, cost total and number of unknown, a `subtype` breakdown, the judge verdict breakdown.
11. Pin `TOTAL_BUDGET_USD` at 3.00 or lower.

Hints

- 9.3 lesson, section 5, Parts 1, 3 and 4. Also section 8, mistakes 2 to 5 and 8.
- Write the judge call as a function that returns "skipped" when `LAB9_MOCK=1`. That keeps mock runs free.
- Run one trial of one task first and check it by eye. Then scale. A broken grader repeated 100 times is still broken. (9.3 lesson, section 7.)

Steps in order

1. Run the harness with `LAB9_MOCK=1`. Fix the plumbing for free.
2. Run one real trial. Read the recorded file and the reply.
3. Run the real baseline: 8 tasks x 3 trials.
4. Before you read the harness's grades, hand-score the first 8 trials. Use a score sheet: task, trial, pass or fail on category, pass or fail on reason. Then compare your sheet with the harness.
5. Check your Console usage against the cost you expected.

Check

- The number of records equals tasks x trials, unless the budget guard stopped the run. If it stopped, the report says so.
- A trial that hit a limit or raised is in the records, marked failed. Test this by setting `max_turns=1` for one run, then restore it.
- Your hand sheet and the harness agree on the category grade for all 8 trials. If they do not, find out whose rule is wrong before you go on.
- The report names every trial count next to every rate.
- A task with 0 of 3 passes makes you read its transcripts and its grader before you blame the agent. (9.3 lesson, 3.6.)

---

## Milestone 4. Trajectory review and one fix (0.75 h)

Goal: find a wasteful or wrong path in your recorded runs, fix one thing, and show the measured change. (9.4 lesson, sections 3 to 6.)

Requirements

1. Before you read any trajectory, write the rules for "wasteful" in code or in a list. Use at least: the same tool with the same input twice in a row, an identical retry after an error, and a step budget. Pick the budget rule yourself, for example twice the median of passing runs. (9.4 lesson, 3.5.)
2. Run your rules over every file in `runs/baseline/`. Print counts per trial.
3. Add tool-call rules per task: required call, forbidden call. Report problems per task. Use them to find things to investigate, not as pass or fail. (9.4 lesson, 3.8 and 3.10.)
4. Add a router check on the first call of each trial. Expected: the order-lookup tool for tasks with an order ID, and no tool for tasks without one. Report selection and arguments as two separate numbers. (9.4 lesson, 3.11.)
5. Read at least 10 runs by hand: the failing ones and the most expensive ones. If fewer than 10 exist, read all of them and say so. Write one open-ended note per run.
6. Give each run one failure category. Count the categories. Find the earliest wrong step, not only the last. (9.4 lesson, 3.5 and 3.7.)
7. Pick the largest category. Make one change to fix it. Write down what you changed.
8. Rerun the same frozen task set with the same number of trials, to a new name such as `after`. Do not change the tasks or the graders.
9. Fill a before and after table: accuracy with counts, reliability, latency, cost estimate, tokens per run, steps per run. Report a rise in cost or a fall in accuracy honestly.

Hints

- 9.4 lesson, section 5, Parts 2 and 3, and section 6 steps 3 to 7.
- Likely fix types: tighten a tool description, return less from a tool, add a tool parameter, cap `max_turns`, add a rule to the prompt. (9.4 lesson, section 6.) Pick one.
- A trajectory file holds a 300-character copy of each tool result. Use it to see how big results are.
- Compare tokens and steps as well as dollars. `total_cost_usd` is an estimate, not billing data. (9.4 lesson, section 6.)
- If your agent shows no waste, do not invent any. Take the largest failure category you do see, and say that waste was not the finding.
- Practise the analyser on mock runs first. They contain planted repeats.

Check

- Your wasteful rules were written before your reading, and the file shows that (a commit, a timestamp, or an ordered note).
- Exactly one thing changed between `baseline` and `after`. You can name it.
- Both runs used the same tasks, the same trials and the same graders.
- Your table does not claim an improvement the data cannot support. With 3 trials per task, say what the counts can and cannot show. (9.1 lesson, section 7.)
- Your category counts add up to the number of runs you read.

---

## Milestone 5. Follow a failure in a trace (0.5 h)

Goal: add tracing to one agent run so a failed run can be followed from request to cause. (9.5 lesson, section 4.)

Requirements

1. Start a local collector. Use the config and command in `starter.md` S8.
2. Switch telemetry on through environment variables passed in `env`. Traces need the beta switch. Never use the `console` exporter. (9.5 lesson, 3.6.)
3. Open a parent span in your own code before you call the agent. Put a `request.id` attribute on it. Print one structured log line with the same request ID. (9.5 lesson, 3.2 and 3.8.)
4. Plant a failure: set `LAB9_FAIL_LOOKUP=1` and run an order task, such as T1.
5. Without reading the agent code, follow the run from the request ID to the cause. Name each span you open, in order, and the attributes you read on each. (9.5 lesson, "How to follow a failed run from request to cause".)
6. Write down where the failure is visible, and where it is not. In particular, what does your own `handle_request` span say?
7. Check that no prompt text or tool output is in the telemetry. Leave the content flags unset.
8. Complete the hand-mapping table from the 9.5 lesson, section 4: which `claude_code.*` span lines up with `invoke_agent`, `chat` and `execute_tool`, and which attributes are present or missing. Say it is your own conclusion, not a documented equivalence. (9.5 lesson, 3.10.)

Hints

- 9.5 lesson, section 5, Parts 1 to 3, and section 8, mistakes 2, 3, 4, 6 and 8.
- If nothing arrives and nothing errors, read the lines your stderr callback prints. Export errors are silent otherwise. (9.5 lesson, section 8, mistake 3.)
- By default `error` on `claude_code.tool.execution` is a category, not the message. The full text needs `OTEL_LOG_TOOL_DETAILS=1`. Use that flag only with this synthetic data, and unset it after. `error_class` needs Claude Code v2.1.268 or later. (9.5 lesson, section 4.)
- `tool_name` is on the parent `claude_code.tool` span. Join the two spans on `tool_use_id`.
- Your own span may not be marked `Error`. A tool failure does not stop the agent loop. Read the agent's spans. (9.5 lesson, section 8, mistake 8.)
- Optional stretch, with an account and a cost risk: send the same run to Langfuse (`starter.md` S8). Say whether the failed tool shows up as a failure there. It was not tested in our notes.

Check

- You can hand someone a request ID and they can find your trace.
- Your walk-through names the failing tool, the span that shows it, and the attribute that proves it. Or it says plainly what the trace did not show.
- Your note says whether `success` was false on the tool execution span. The lesson expected it but did not confirm it.
- You wrote down what you could not confirm: for example, whether your own span arrived before the script exited.
- If you could not use a collector, your report says so and says which route you used instead.

---

## Milestone 6. One-page results report (0.25 h)

Goal: one page that someone else can read and rerun from. (9.3 lesson, section 6, "Results are kept and read".)

Requirements

The page holds these sections. Keep it to one page.

1. Header: agent under test, agent model alias, judge model, SDK version, trials per task, number of tasks, date, limits used.
2. Baseline results: accuracy with counts, reliability, latency (median and p95), cost estimate with the number of unknown, `subtype` breakdown.
3. Graders: raw agreement and kappa for the judge, its self-agreement, the unknown and unparseable counts, and one sentence on which grader you trust for what.
4. Trajectory review: the failure categories with counts, and the wasteful-path findings.
5. The fix: what you changed, and the before and after table.
6. One followed trace: the request ID pattern, the failing span, the cause.
7. What a framework would add. Name three things from the 9.3 lesson, section 7. Name two costs. Say when you would switch, and one case where you would keep your own harness.
8. Limits: what the sample cannot show, and what you could not confirm.

Check

- Every rate has a count beside it.
- Someone can reproduce the run from your header and your task file.
- No claim goes further than the data. A "better" needs a before and after with the same set.
- No secret, no real data and no trajectory file is in the report or in a repository.
- Compare your work with `rubric.md`, then read `solution.md`.
