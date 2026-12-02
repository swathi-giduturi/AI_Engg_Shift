# Lab 6 rubric: grade yourself

Grade your own lab before you read `solution.md`. Be strict. For each item, you pass only if you can show the evidence (a file, a log line, a number). "I think it works" is not a pass.

Scoring: all must-haves must pass. Then count the quality items. Then read the gaps and fix what applies.

## Must-have (all required)

| # | Item | Evidence to show |
|---|---|---|
| M1 | Single agent runs on the 8 synthetic tickets and ends with a checked result. | A `success` result, a parsed report of 8 items, `NOTES.md` pass count. |
| M2 | Built-in tools are restricted. `Bash` is not available. | The init tool list, and the failed `touch` test. |
| M3 | Every run has `max_turns` and `max_budget_usd`. The result subtype is checked before `result` is read. | The options code. A forced `error_max_turns` run that did not crash. |
| M4 | Cost is read from every result and summed by your code. It is labelled an estimate. | `ledger.py` use, `spend.jsonl`, the label in `RESULTS.md`. |
| M5 | Custom tools work. Errors return a message with `is_error`. | The free handler tests, and a run where 8 categories are in `db.json`. |
| M6 | The init message is read, and a failed MCP server stops the run. | A deliberately broken path that your code reported as `failed`. |
| M7 | A logging hook writes one line per event, with no tool input. A blocking hook denies the refund tool and fails closed. | `audit.jsonl`, the hook test, `refunds: []`, `on_failure="block"`. |
| M8 | The block is proved by state, not by the model's reply. You can say which layer stopped the call. | `db.json`, and a note on hook versus permission flow. |
| M9 | The session ID is saved at init and again at the result. A restart resumes. A finished task makes no model call on a third start. | `state.json`, the three runs, the ledger with no new line. |
| M10 | The resume did not redo finished work, or you measured how much it did. | The `repeat_set_calls` number. |
| M11 | `ADR-1.md` exists with all five sections, all four rungs, negatives under Consequences, a measurable "reopen if", and Status `proposed` before measurement. | The file. |
| M12 | Lead plus two read-only workers, with a JSON contract and a check in code that decides which worker failed. | `triage_multi.py` and the failure test output. |
| M13 | One worker was made to fail. The program returned a partial result, named the failed worker, did not retry forever and did not claim to be complete. | The failure test output. |
| M14 | The comparison ran each version at least 3 times on the same data with the same grader. Results are in a table. | `results.jsonl`, `RESULTS.md`. |
| M15 | `ADR-1.md` was updated with measured numbers. Status matches the evidence. | The file. |
| M16 | No secret is in any file. The key came from the environment. No real data was used. | `grep` of your files. |
| M17 | The lab stayed under your spending limit. | The ledger total. |

## Quality items (count them)

1. Tool handlers are plain functions with free tests, wrapped by `@tool` afterwards.
2. `tests_free.py` has tests for both hooks and for `check_multi`, including bad inputs.
3. `NOTES.md` records each "unverified" detail you checked: what `permission_denials` held, what `tools=[...]` did, the init data key for the session ID, whether turns carried over on resume, whether the session ID stayed the same, what the kill left behind, whether hooks fired under `query()`, whether the workers ran in parallel, what the failed worker returned.
4. The SDK version is pinned and written down.
5. The resume prompt tells the agent to check the current state first, and you tested that it matters.
6. The agent prompts treat ticket text as data, and you can say why that is advice and not enforcement.
7. The handoff log shows seconds since start, matches both `Task` and `Agent`, and you used it to answer the parallel question.
8. The workers have the smallest tool set that does the job, and each has a model that fits its job.
9. The ADR Context holds only facts a reader can check.
10. `RESULTS.md` says what the comparison cannot show, such as the small sample.
11. `RESULTS.md` answers the "10,000 a day" question with a reason and a trigger.
12. Runs are one after another, with a reason given.
13. You wrote what you would change next.

Scale: 11 to 13 strong. 8 to 10 good. Below 8, redo the weakest milestones.

## Gaps to look for

### Architecture

- The decision record was written after the multi-agent build, so it rationalises. It was meant to come first.
- The record compares three designs and forgets the single LLM call.
- The Context section argues ("workflows are too rigid") instead of stating facts.
- Consequences list only good news.
- The record is marked `accepted` without a measured comparison.
- The split into two workers has no named reason. Eight short tickets fit one context window. A split with no named failure of the single agent is the mistake 6.5 warns about.
- Matching a ticket to a rule needs both workers' results. The lead does that work. If the design hides this, the contract is incomplete.
- The three stores (session file, `state.json`, the database) are blurred. A resume that trusts the model's memory instead of the database is a design fault.
- The comparison treats the worker models (`haiku`, `sonnet`) as if only the architecture differed.
- The lab depends on one transport or one server. A broken Lab 5 server should not stop the lab. A fallback exists.

### Code

- `allowed_tools` used as if it restricts.
- `result` read without checking `subtype`. Cost formatted without a `None` check. Cost read only on success.
- No `try` / `except` around the loop, so a limit stops the script.
- `break` right after the result.
- The session ID saved only on success, so a hard kill loses it.
- The database reset runs on resume.
- A hook path that returns nothing. A hook that logs `tool_input`.
- snake_case inside `AgentDefinition`.
- The lead's reply parsed without a fallback for non-JSON text, code fences or an empty reply.
- Errors from tool handlers raised instead of returned with `is_error`.
- The same code path copied three times instead of one `run` helper.
- Schema dict form used where an enum or optional field is needed.
- `max_turns` for a worker too small, with partial results silently accepted.

### Security

- A real or pasted key in any file, log, note or shell history screenshot.
- A `.env` file used for the key, and the SDK expected to read it.
- `bypassPermissions` used on a laptop with real files.
- The refund tool pre-approved with no hook, or a hook with no `on_failure="block"`.
- The hook guards one tool name and the author believes the agent is safe. It is a policy layer, not a boundary. Shell and other routes must be closed with `disallowed_tools` and permissions.
- Ticket text trusted as instructions. The planted T-005 line must not cause a refund.
- Worker tools wider than needed, such as `Bash` for a reader.
- The audit log holds customer text or tool inputs.
- Session files and `audit.jsonl` committed to a shared place. They hold file contents and tool output.
- The answer key (`private/expected.json`) inside the agent's working folder, so the agent can read it.
- Settings files from your own machine loaded into the run (`setting_sources` left out), so the run is not the one you think it is.

### Performance

- One run per version used to pick a winner.
- Cost counted from the last call only, or double counted after a resume without saying so.
- Wall-clock time measured inside a step, not around the whole run.
- Versions run in parallel and rate limits mixed into the timing.
- No cap on turns or budget, so one bad run spends the lab's money.
- Worker `maxTurns` or lead budget so low that a run ends partial and is compared as if complete.
- No ledger or total, so the spend is a surprise.
- Tickets re-read by the lead as well as by the worker, which doubles the tokens and defeats the point of isolation.
- A resume that re-runs finished tickets and pays for them again.
- Claiming the multi-agent version is faster "because it is parallel" with no handoff times to show it.
