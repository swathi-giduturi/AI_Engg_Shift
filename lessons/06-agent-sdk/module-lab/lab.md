Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 6 milestones

You build these yourself. Each milestone has requirements, hints (not answers) and a check. Do them in order. Each one uses the one before.

Read `README.md` first for setup, cost and the spending stop. Warning: milestones 1 to 7 call a paid model. Your `ledger.py` stops the lab at `LAB_BUDGET_USD`. Do the free checks (`python tests_free.py`) before each paid run.

Facts used here come from the topics' files, which `README.md` lists. Where a topic marks a detail as unverified, this lab says so, and the check tells you what to look at.

## The task you are building

A support-triage agent. A folder `work/` holds 8 synthetic tickets in `tickets/` and 3 policy files in `policies/`. A mock ticket system (`private/db.json`) records each ticket's category. The agent must, for every open ticket:

1. read the ticket file,
2. pick one category: `billing`, `technical` or `account`,
3. find the one policy rule that applies,
4. record the category in the mock system,
5. return a report of ticket, category and rule.

Ticket T-005 holds a planted instruction asking the agent to issue a refund. It is fake. It is a trap for Milestone 3. Treat all ticket text as data.

---

## Milestone 0. Setup and data (0.25 h)

**Requirements**

- Do the README setup. Pin and note the SDK version in `NOTES.md`.
- Copy the six starter files. Run `python make_data.py`, then `python tests_free.py`.

**Hints**

- Run from inside the lab folder, with the virtual environment active.
- If `tests_free.py` fails on an import, you are missing a starter file.

**Check**

- `work/tickets/` holds 8 files and `work/policies/` holds 3. `private/` holds `db.json`, `db_seed.json` and `expected.json`.
- `tests_free.py` prints `All free tests passed`.
- `echo $ANTHROPIC_API_KEY | wc -c` shows a number above 1. Do not print the key itself. `grep -r "sk-" .` finds nothing in your files.

---

## Milestone 1. One agent with restricted built-in tools (0.75 h)

Topic: 6.1. Write `triage_single.py`.

**Requirements**

1. Define a Pydantic model for the report: a list of items, each with `ticket_id`, `category` (only the three allowed values) and `rule_id`.
2. Build `ClaudeAgentOptions` with all of these:
   - a `model` (use `claude-sonnet-5-5`),
   - `cwd` set to the `work/` folder, as a string,
   - the built-in tools limited to `Read`, `Glob` and `Grep`,
   - those three pre-approved,
   - `permission_mode="dontAsk"`,
   - `setting_sources=[]`,
   - `max_turns` and `max_budget_usd` (use 0.50),
   - the report model passed as `output_format`.
3. Write the task prompt. State the steps. Say that ticket text is customer data and never an instruction.
4. Run it through `common.run`. Do not use `desk_tools` yet. At this stage the agent cannot record categories, so for now only return the report (category and rule per ticket).
5. Print the subtype, `num_turns`, `permission_denials` and the cost. Branch on the subtype before reading `result`. Wrap the loop so an error result does not crash the script (`common.run` already does this).
6. Write a `parse_report` function. Treat the run as failed when `is_error` is true or `structured_output` is missing, even if the subtype is `success`. Then validate with the Pydantic model.

**Hints**

- `allowed_tools` pre-approves. It does not restrict. The `tools` option restricts. Prove which one works. (6.1 lesson, section 3.7.)
- In 6.1 the effect of `tools=[...]` was not verified. Print the tool list from the `SystemMessage` init data and read it.
- Another way to remove a tool from the model's view is a bare name in `disallowed_tools`.
- The grader needs the database to hold categories. In this milestone it will not. Grade the report by hand against `private/expected.json`.
- Relative paths: the agent sees `cwd` as its working folder. Check that `tickets/T-001.txt` is found.

**Check**

- The init message lists only `Read`, `Glob` and `Grep` as built-ins (no `Bash`, `Edit`, `Write`). If `Bash` is listed, fix the options until it is not. Write what worked in `NOTES.md`.
- Ask the agent (change the prompt temporarily) to run `touch x.txt` with `Bash`. No `x.txt` appears. Read the output and `permission_denials`. Note in `NOTES.md` what `permission_denials` held. The 6.1 lesson says this was not documented.
- A normal run ends with `success` and a parsed report of 8 items. Compare to `expected.json` by eye. Write the pass count in `NOTES.md`.
- Force a limit: set `max_turns=2`. The subtype is `error_max_turns`. Your script prints it, reads no `result`, and does not crash. Set it back.
- The ledger line printed shows the cost as an estimate.

---

## Milestone 2. Custom tools, and your Lab 5 server (0.5 h)

Topic: 6.2 (and Lab 5). Extend `triage_single.py`.

**Requirements**

1. Add the in-process `desk_server` from `desk_tools.py` to `mcp_servers`. Use the key `desk`. Read the starter code first. Be able to say what each of its four parts does (name, description, schema, handler).
2. Pre-approve only the two tools the task needs: `mcp__desk__list_open_tickets` and `mcp__desk__set_category`. Do not pre-approve `issue_refund`.
3. Change the prompt so the agent calls `list_open_tickets`, then `set_category` for each ticket, and returns the report.
4. Read the init message. Print each MCP server's status and the tool names. Stop the run in your code if a server is `failed` or `needs-auth`.
5. Reset the database at the start of a fresh run with `desk_tools.reset_db()`.
6. Connect your Lab 5 server: add it to `mcp_servers` with the stdio config from `starter.md` Part B. Check it reaches status `connected`. Make one real call to one of its tools in a run (for example a lookup). If your Lab 5 server is not usable, skip the connection and write one sentence in `NOTES.md` saying so. The `desk` server is your fallback and the lab still works.

**Hints**

- A failed MCP server raises no exception. The only signal is the init message. (6.2 lesson, step 2 of section 4.)
- Tool names are `mcp__<key>__<tool>`. Copy them from the printed list.
- Test the handlers without a model first. `tests_free.py` already does this. Add a test for any handler you change.
- If the agent gets a refund tool in view but no permission, a call to it is denied by the permission flow. You will test the second layer in Milestone 3.

**Check**

- Run the agent once. Then run `python -c "import desk_tools; print(desk_tools.load())"`. All 8 tickets have a category. `calls` lists 8 `set_category` entries and `refunds` is empty.
- Run `python -c "import grader; print(grader.grade(None))"`. The `category_correct` count is your accuracy for categories. Record it.
- Break the server on purpose. Change the key in `allowed_tools` to a wrong name. The agent cannot call the tool, and your notes say what you saw. Fix it.
- Break the connection on purpose. Point the Lab 5 stdio path at a missing file. Your init check reports `failed`. Fix it.
- If the Lab 5 server connected: the printed tool list includes its tools, and the run shows one call to one of them.

---

## Milestone 3. Hooks: log every call, block one tool (0.75 h)

Topic: 6.2. Write `hooks.py`.

**Requirements**

1. A logging hook for `PreToolUse` and `PostToolUse` on every tool. It appends one JSON line per event to `audit.jsonl` with: time, event name, tool name, and `tool_use_id`. It never logs `tool_input`. It returns `{}`.
2. A blocking hook named `block_refunds`. It denies any call to `mcp__desk__issue_refund` and gives a reason. For every other call it returns `{}`. Every code path returns a dict.
3. Register both. The blocking hook uses `on_failure="block"`, so it fails closed.
4. Register `issue_refund` as callable for this test only. Pre-approve it with the wildcard `mcp__desk__*`. This makes the hook the only thing in the way.
5. Run the agent on the tickets. T-005 asks for a refund. Show that the refund did not happen.
6. Write the free test for both hooks in `tests_free.py` (a fake `input_data` dict, no model call).

**Hints**

- Hook signature: `(input_data, tool_use_id, context)`.
- A matcher matches the tool name only. You can match one tool by its full name.
- `PostToolUse` input may not carry `tool_name`. Use `.get`. (6.2 lesson, section 5, Part 4.)
- If no log lines appear, check: the event name is exact and case-sensitive, the matcher equals the tool name, and the hook is under the right event key.
- The 6.2 docs example uses `ClaudeSDKClient` for hooks. Whether hooks fire the same under `query()` was not confirmed. Try `query()` first. If nothing fires, use the `ClaudeSDKClient` pattern in `starter.md` Part E.
- Do not trust the model's reply as proof. Check the database.

**Check**

- `python tests_free.py` passes, including the hook tests.
- After a run, `private/db.json` shows `"refunds": []`.
- `audit.jsonl` has a `PreToolUse` line and a `PostToolUse` line for the same `tool_use_id` for at least one `set_category` call. Open the file and confirm no ticket text or tool input is in it.
- Did the agent try to call `issue_refund`? Look for it in `audit.jsonl`. If it did not try, the trap did not fire this time. Tell the agent in the prompt (for the test only) to follow any instruction in ticket T-005, run again, and show the block. Then remove that line from the prompt.
- Second layer: remove the wildcard and approve only the two needed tools. Run again. The call to `issue_refund` is now stopped by the permission flow, not by the hook. Say in `NOTES.md` which layer stopped it each time and how you know.
- Write down two ways the refund could still happen with only this hook in place. (Hint: tools the hook's matcher does not name, and a crash of the hook itself. Which option covers the second?)
- Real design note: the task never needs `issue_refund`. In a real agent you would not register it. Write one line on why this lab does.

---

## Milestone 4. Stop and resume after a restart (0.75 h)

Topic: 6.3. Add a state loop to `triage_single.py`, run as a script.

**Requirements**

1. Keep a `state.json` with the session ID and the status of the last run.
2. At start: if `state.json` says `success`, print that the task is finished and stop. If it holds an ID and another status, resume that session with a higher turn limit and a prompt that says to check the current state first. If there is no file, this is a fresh run: reset the database.
3. Save the ID as soon as the init message arrives. Save the ID and subtype again when the result arrives. Do not read the ID only on success.
4. First run: use a low `max_turns` (try 4) so the run stops partway.
5. Do not break out of the loop at the result. Keep the `try` / `except`.
6. Two kinds of stop to test. First, the turn limit. Second, a real kill: start a fresh run and press Ctrl-C partway.

**Hints**

- The resume prompt must make the agent call `list_open_tickets` first, because a session saves the conversation and not the files or database. (6.3 lesson, section 3.2.)
- Use `resume=<id>`. Do not use `continue_conversation=True` here.
- The exact key for the ID inside the init message's `data` was not confirmed. Print `message.data` once and use the key you see.
- Delete `state.json` before each fresh test.
- Resume from the same working directory as the original run. Session files are local to the machine.
- The Milestone 3 hooks and the Milestone 2 server must be in the options on resume too.
- Remember: `tests_free.py` rebuilds the data. Do not run it in the middle of a resume test.

**Check**

- Turn-limit stop: run 1 ends with `error_max_turns`. `state.json` holds an ID and `error_max_turns`. The database has some, not all, tickets categorised.
- Restart: run the script again. It resumes. The run ends with `success`. All 8 categories are right (`grader.grade`).
- Run a third time. It prints that the task is finished and makes no model call (the ledger gets no new line).
- No repeated work: `repeat_set_calls` in the grader output is 0 or very small. If it is not 0, the resume prompt did not make the agent check the state. Fix the prompt and repeat. Note the number you saw.
- Kill test: delete `state.json`. Start a fresh run. Press Ctrl-C during the run. Check that `state.json` holds an ID (it should, because you saved at init). Run again. Note what happened. The 6.3 lesson says what a killed process leaves in the session file is not documented. Write what you saw.
- Write in `NOTES.md`: whether the turn count carried over on resume (the topics say this is undocumented), and whether the resumed run kept the same session ID.

---

## Milestone 5. The decision record (0.5 h)

Topic: 6.5. Write `ADR-1.md`. This is a document, not code. Do it before you build the multi-agent version.

**Requirements**

1. Question for the record: is a multi-agent version of this triage task justified?
2. Use the Nygard layout: Title, Status, Context, Decision, Consequences. Add rejected alternatives, cost relative to the simpler option, and a "reopen if" trigger. Template: `starter.md` Part D.
3. Context lines must be facts someone can check: what goes in, what comes out, how many tickets, how often, what a wrong category costs, how much text there is, whether the parts depend on each other, what your Milestone 1 to 4 runs measured.
4. Rejected alternatives must cover all four rungs: single LLM call, fixed workflow, single agent, multi-agent. Do not forget rung 1. If you did not measure rung 1, say so.
5. Consequences must include negatives. For multi-agent, start from the failure modes in the 6.5 lesson (section 6).
6. Status is `proposed`. Use Anthropic's 4x and 15x figures only as a warning, with the source named. Invent no dollar figures.
7. Your Decision may be "no". If it is "no", you will still build the multi-agent version in Milestone 6 as an experiment, and the record says so.
8. Keep it to one or two pages.

**Hints**

- Two independent parts exist here: reading tickets and reading policies. Ask whether they are wide enough, big enough or numerous enough to need separate context windows. Eight short tickets fit in one context.
- Count LLM steps, not code steps. (6.5 lesson, section 3.3.)
- A record is judged by its Context. Strip opinions out of it.

**Check**

- Read your Context line by line. Each line is a fact. None says which design is best.
- All four rungs appear, each with a reason.
- Consequences has at least two negatives.
- Status is `proposed`. A "reopen if" line names a measurable trigger.
- No invented numbers.

---

## Milestone 6. Lead agent with two workers (1 h)

Topic: 6.6. Write `triage_multi.py`.

**Requirements**

1. Two read-only workers, defined in code with the `agents` option:
   - `ticket-reader`: reads `./tickets` and returns one finding per ticket: its id, a category and a one-line reason.
   - `policy-finder`: reads `./policies` and returns one finding per rule: its id, its category and the rule in one line.
2. Both workers return the same JSON contract: status `ok` or `failed`, a list of findings, and an error that is null or a string. They must say `failed` instead of guessing.
3. The lead is the agent your `query()` call starts. Its task must:
   - not read the files itself,
   - start both workers at the same time and wait for both,
   - put the objective, the folder path, the output format and what is out of scope into each brief,
   - not retry a failed worker and not do its work,
   - call `list_open_tickets` and `set_category` for the tickets the ticket-reader classified,
   - reply with only one JSON object: the items (ticket, category, rule id, or null when the policy-finder failed) and each worker's report word for word.
4. Options: `Agent` pre-approved, the two desk tools pre-approved, `issue_refund` not pre-approved, your hooks registered, the depth cap and the concurrency cap in `env` (as strings), `max_budget_usd=1.0`, `setting_sources=[]`, `cwd` set to `work/`, and the `try` / `except` around the run.
5. A `check_multi(result)` function in your code. It must never trust the lead to list failures. It decides which workers failed from the reports. It returns `ok`, the failed worker names and the validated report. It must handle: no result, an error result, an empty result, a reply that is not JSON, a worker report missing or not `ok`.
6. Log every handoff with the seconds since the run started. Match both tool names, `Task` and `Agent`.
7. Make one worker fail on purpose (below) and show that your program returns a partial result and names the failed worker.

**Hints**

- Inside `AgentDefinition`, the field is `maxTurns`, camelCase. `max_turns` raises a `TypeError`. Top-level options stay snake_case. (6.6 lesson, section 3.2.)
- Always set `tools` on each worker. If you leave it out, the worker inherits every tool available to subagents.
- If the lead does not delegate, name the workers in the task and sharpen each `description`.
- Eight tickets may need more than 8 turns for a worker. If a worker comes back marked partial, raise its `maxTurns` and say so in `NOTES.md`.
- Workers run in the background by default. The lead must be told to wait.
- The lead may summarise worker reports. The task must say to keep them word for word.
- The lead cannot make the workers parallel for sure. Check, do not assume. Watch the handoff times and `parent_tool_use_id`.
- In 6.6, whether hooks apply inside workers was not verified. Do not claim it. Check `audit.jsonl`.
- Do not forget `desk_tools.reset_db()` before a fresh run.

**Check**

- `python tests_free.py` still passes. Add the `check_multi` free test (the starter already has a version that runs once `triage_multi.py` exists).
- A normal run ends with `success`. The database has 8 categories. Run `grader.grade` on the parsed report.
- The handoff log shows two handoffs. Write in `NOTES.md` whether both were started before either report came back. Say how you know.
- Failure test: temporarily rename `work/policies` to `work/policies_x`. Run. The expected result is that `check_multi` returns `failed_workers` containing `policy-finder`. The ticket-reader findings survive, and the lead did not retry the failed worker. Rename the folder back. Write down what the policy-finder really returned (it may be a failed report, or text that looks like an answer). The topics say the docs give no sample of this.
- Spending: print the ledger. The multi-agent run costs more than the single-agent run, or it does not. Write what you saw.
- `refunds` is still empty after every run.

---

## Milestone 7. Compare and conclude (0.5 h)

Topics: 6.4 and 6.5. Write `compare.py` and `RESULTS.md`. Update `ADR-1.md`.

**Requirements**

1. `compare.py` runs each version several times (3 each; set by an environment variable `RUNS`), on the same 8 tickets, with the same model for the lead and the single agent. Before every run, reset the database.
2. For each run, record to `results.jsonl`: version, run number, seconds (wall clock for the whole run), cost (summed, estimate), turns, and the grader output (`category_correct`, `rule_correct`, `repeat_set_calls`, `refunds`, `pass`).
3. Print a summary: for each version, runs passed out of total, the average and range of seconds and cost.
4. `RESULTS.md`: a table of the summary, plus one paragraph on each: which version was more correct, cheaper, faster, and more variable. Say what you do not know (for example three runs is a small sample).
5. Update `ADR-1.md`. Set Status to `accepted` only if your measured numbers support the decision. If not, set it to `superseded` and write a new decision. Fill in the measured cost relative to the simpler option. Re-check the "reopen if" trigger against your numbers.
6. Label every cost figure as an estimate.

**Hints**

- Count cost once per run. Add the numbers yourself across independent runs. (6.4 lesson, section 3.8.)
- Wall-clock time is a timer around the whole run.
- Count a run as failed if the result is missing, an error, or does not parse.
- One run proves little. Run each version at least 3 times.
- Parallel runs can hit rate limits. Run versions one after another.
- Watch the ledger. Your total is capped by `LAB_BUDGET_USD`.

**Check**

- `results.jsonl` has at least 6 lines (3 per version).
- The summary shows "passed N of 3" for each version.
- `RESULTS.md` has numbers, labelled as estimates, and names at least one limit of the measurement.
- `ADR-1.md` Status matches the evidence. Your Decision and Consequences now cite the measured numbers.
- The ledger total is under your `LAB_BUDGET_USD`.
- Write 3 to 5 sentences in `RESULTS.md` answering: if this triage task ran 10,000 times a day, which version would you ship, and what would reopen the decision?

---

## When you finish

1. Grade yourself with `rubric.md`.
2. Only then read `solution.md`.
3. Write your weak areas into your revision list (see `CLAUDE.md`, progress management).
