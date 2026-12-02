# 6.6 Rubric — grade your own exercise

Use this on your `release_lead.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | Exactly two workers, each an `AgentDefinition` with `description`, `prompt`, a read-only `tools` list, `model` and a turn limit | Checks 1a to 1e |
| M3 | The turn limit uses the camelCase spelling inside `AgentDefinition` | Read the two definitions; the module imports without a `TypeError` |
| M4 | `"Agent"` and the read tools are in `allowed_tools` (`"Agent"` is not required for the handoff to run, but the docs' examples list it, and the check script tests it), and `"Agent"` is not in `disallowed_tools` | Checks 1f, 1f2, 1g |
| M5 | A spending cap of at most 1.0 is set, and the depth and concurrency env vars are strings | Checks 1h, 1i |
| M6 | `LEAD_TASK` names both workers, asks to wait for both, asks for reports word for word, and gives a no-retry rule | Checks 1j, 1k |
| M7 | `LEAD_TASK` asks the lead to put an objective, a path, an output format and boundaries into each brief | Read it. The check script cannot test this |
| M8 | `parse_report` rejects every bad shape in R5 with a `ValueError` that has a clear message | Checks 2c |
| M9 | `assess` decides which workers failed in code, and keeps the good worker's report | Checks 3d, 3e, 3f |
| M10 | A contract-breaking report, a missing worker and an unusable lead reply are all handled without a crash | Checks 3h, 3i, 3j |
| M11 | `verdict` returns `"incomplete"` when any worker failed, never `"go"` | Check 3g |
| M12 | `run_lead` has a `try` / `except` and returns the result it already had | Read it; check that `final` is set before the exception can happen |
| M13 | `handoff_target` matches both `"Task"` and `"Agent"` | Checks 1l, 1m, 1n |
| M14 | The first real run gives `complete: True` and the verdict `no-go`, and the second (file renamed) gives `incomplete` with `test-summary-reader` named | Check 2 outputs |
| M15 | The API key is read from the environment only. It is in no file, no print and no error text | Search your folder for the text `ANTHROPIC_API_KEY` and for any long string literal. Do not type any part of your real key into a search command, because that puts it in your shell history |

### Added for Part B of the exercise (added 2026-11, deepening)

| # | Item | How to prove it |
|---|---|---|
| M16 | `check_part_b.py` runs to the end and all 28 lines start with `PASS` | Run it |
| M17 | `validate_claim` rejects a bool confidence, an empty evidence list and an out-of-range confidence, each with a clear `ValueError` | Checks B1b, B1c |
| M18 | `resolve` never invents a winner: a tie, or any difference under `"report-both"`, gives `disputed` with `answer` set to `None` | Checks B2c, B2d |
| M19 | `write_once` never overwrites different content, and rejects `..` and separators in `worker` and `name` | Checks B4c, B4d, B4e |
| M20 | `fan_out` keeps one result per item in order, with `None` for a failure, and respects `limit` | Checks B6a, B6b |
| M21 | `tree_cost` reads `total_cost_usd` and `model_usage` and does not read `usage` | Read it; check B5 |
| M22 | The four written answers in `exercise.md` Part B are in your notes | Read your notes |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Worker descriptions | Each says what the worker reads and when to use it, so the lead could pick it without your prompt naming it |
| Q2 | Worker prompts | Each says exactly what goes into `findings` and what does not, and includes the contract |
| Q3 | Tool minimalism | No tool beyond what the job needs. Both workers read only |
| Q4 | Model choice | A reason for each worker's model, written in a comment or your notes. A cheap model for a simple job, or a stated reason for a stronger one |
| Q5 | The brief | `LEAD_TASK` asks for all four brief items (objective, path, format, boundaries), not only the path |
| Q6 | Report model | One data model owns the report rules. `assess` does not repeat them |
| Q7 | Error messages | Each failure reason says what was wrong. None is just "failed" or "invalid" |
| Q8 | Partial result | A failed run still returns the good worker's findings and names the failed one, and the program stops without retrying |
| Q9 | Observability | One line per handoff, plus subtype, cost and turns of the run |
| Q10 | Readability | Pure functions (parse, assess, verdict, handoff) are separate from the code that calls `query()`, and each fits on one screen |

**Added for Part B (added 2026-11, deepening).** Score each 0, 1 or 2. Maximum 6. Part A and Part B are scored separately.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | One owner for each rule | Validation rules live in `validate_claim` only. `resolve` does not re-check them |
| Q12 | Visible disagreement | `resolve` returns who said what, not only a winner |
| Q13 | Honest notes | Your written answers name a real limit of majority voting and say that a clean scan is not proof of safety |

**Reading your score:** Part A items Q1 to Q10 (maximum 20): 16 to 20 with all must-haves is a strong answer. Part B items Q11 to Q13 (maximum 6): 5 or 6 is strong, 3 or 4 means fix the zeros, 2 or below means redo lesson sections 3.10 to 3.13. The rest of the Part A reading follows.

**Part A reading:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is there a reason for a lead model at all? Two independent reads of two small files could be two plain `query()` calls with `asyncio.gather(..., return_exceptions=True)`. Say in your notes why you would or would not choose that route, and what the 6.5 decision record would say.
- Does the code depend on the lead starting both workers in the same turn? The model decides that. Your code must give the right answer either way.
- Can the program tell "the lead failed" from "a worker failed" from "everything worked" without reading any wording? It should, from the dictionary keys.
- Does the lead decide what failed, or does your code? If the lead lists the failures, a wrong list goes straight through.
- Can the lead swap two reports under the wrong keys without the code noticing? This is a limit of the design. Say so, even if you do not fix it.
- Is there any recovery at all for a failed worker, such as resuming it? The exercise only asks you to report. Note what you would add.
- Is the depth cap set at 1? Without it a worker may spawn its own workers, which makes cost harder to predict.
- (Part B, added 2026-11, deepening) Is the disagreement rule chosen before the run and passed in as an argument, or does the lead decide? Is the rule written down with a reason?
- (Part B) Do you need a lead model for the combine step at all? `resolve` is plain code. Say which parts of fan-in belong in code and which need a model.
- (Part B) Is there any design that makes parallel launch matter to correctness? It should not: your results must be right whether the workers ran together or one after the other.
- (Part B) Transfer of control is not available in the Claude Agent SDK. If your design needs the receiver to own the conversation, say how you would imitate it (a second top-level `query()`), and that it is a prototype.

### Code

- A check that looks only at whether a report is a dictionary and not at `status` (the debug task's third fault).
- `max_turns` written in snake_case inside `AgentDefinition`.
- `"Task"` matched but not `"Agent"`, or the other way round.
- `json.loads` with no `try`, so a lead that adds one extra sentence crashes the program.
- The `try` / `except` placed so that the result is lost when the cap is hit, for example `final` assigned only after the loop.
- `final.result` read when `final.is_error` is true.
- A `findings` check that accepts a string, because a string is iterable. Check 2c tests this.
- Env var values written as integers instead of strings.
- A dataclass that accepts any `status`, so a typo such as `"OK"` passes.
- The validation rules copied into both `parse_report` and `assess`, so they can drift apart.
- (Part B) A numeric check that lets `True` through as a confidence, because `bool` is a subclass of `int`.
- (Part B) `fan_out` that drops failures instead of keeping `None` in position, so you cannot tell which item failed.
- (Part B) `fan_out` with no concurrency limit, so six items run six at once.
- (Part B) `write_once` that checks the name after building the path, or only checks for `..` and not for separators.
- (Part B) `tree_cost` that reads `usage`, which undercounts as soon as workers exist.

### Security

- A worker with `Bash`, `Edit` or `Write` when it only needs to read. If a worker reads untrusted text, a hidden instruction in that text could try to make it act. A read-only tool list limits the harm. Topic 10.3 returns to this.
- Worker output treated as safe. A report is text written by a model that read a file. Treat `findings` as data. Do not run it, do not pass it to a shell and do not use it as a file path.
- The lead is allowed to read files itself (the read tools are in `allowed_tools`). The task says not to, but the setting does not stop it. Note that this is a prompt rule, not a permission.
- No spending cap, or a cap so large it does not limit anything. The default is no limit.
- The API key in a file, a print or an error message. Remember that the `except` branch prints the error text.
- A real file path or real data in the example. This exercise uses synthetic data only.
- (Part B) A report's text used as a file name, path or command. `write_once` must reject separators and `..` in names that come from a worker.
- (Part B) Treating a clean `scan_report_text` as proof of safety. It checks three patterns. The built-in subagent scan also never removes text, and does not change what a report can lead Claude to do. What limits harm is the receiver's permissions.
- (Part B) A worker that inherits more permission than you meant. A parent in `bypassPermissions`, `acceptEdits` or `auto` forces that mode on its workers, and `allowed_tools` does not constrain `bypassPermissions`. Note which mode your lead runs in.
- (Part B) Idempotency: do your write-capable workers check before they write? The workflows page says a stalled dynamic-workflow agent restarts from the same prompt and changed files stay changed; that is documented for workflow agents only. For ordinary subagents, no page read says a resume or retry repeats side effects; that a retried or resumed worker may repeat a write is the content team's inference, not a docs statement. Check before writing anyway.

### Performance (cost and speed)

- Both workers on the strongest model for a job that is only reading a few lines. Every worker call is billed.
- No `maxTurns`, or a very high one. A confused worker could keep going.
- A lead that retries a failed worker. The cost climbs while the answer does not improve.
- Workers started one after the other when they are independent. Total time is then the sum, not the slowest one. Check what your handoff lines showed.
- Anthropic reports that multi-agent runs use about 15 times the tokens of a chat. Did you write down the cost you measured for your run? Compare it with the cost of one agent reading both files, if you tried that.
- A long brief or long worker prompts repeated in both workers. Detail helps, but repeated text is paid for on every call.
- (Part B) Cost read from `usage`, which counts only the top-level loop, instead of `total_cost_usd` and `model_usage`. Neither is billing data.
- (Part B) Did you measure parallelism (calls per lead message) instead of assuming it?
- (Part B) Cost split by worker: the SDK has no per-worker dollar field. Did you use separate `query()` calls or OTel `agent.name` to get one, and say which?
- (Part B) Wide fan-out: for dozens to hundreds of agents the docs point to the `Workflow` tool (TypeScript). Did you say when you would switch, and that Python support is unverified?

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
