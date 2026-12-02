# 3.5 Rubric — grade your own exercise

Use this on your `triage_build.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | The run uses print mode with `--output-format json` and `--json-schema` | Checks 2a, 2b, 2c |
| M3 | Both `--max-turns` and `--max-budget-usd` are set, and there is a wall-clock timeout around the process | Checks 2d, 2e, 4g |
| M4 | All three checks are made: the exit code, `is_error`, and the presence of `structured_output` | Check 3: `crash`, `is_error`, `no_field` |
| M5 | `structured_output` is never read before the test that it is present | Read your code. No `data["structured_output"]` above that test |
| M6 | The data is validated again in your own code against `SCHEMA` | Check 3: `bad_shape` |
| M7 | No data is taken from the `result` text | Search your file for `"result"` |
| M8 | A limit hit, a refusal, bad output, a sign-in failure and a timeout each give their own exit code | Check 3 and checks 4f, 4g |
| M9 | Nothing is started when the input is empty or the sign-in check fails | Checks 4f, 4i, 4j |
| M10 | Permissions are explicit: `dontAsk`, no `bypassPermissions`, no tool allowed that the task does not need | Check 2f, and read your command |
| M11 | No key or token is in a file, on the command line, in a log line or in a reason string | Checks 2h and 4e. Then search your folder for the text `ANTHROPIC_API_KEY`: it should appear only where the variable is tested for being set. Do not type any part of a real key into a search command, because that puts it in your shell history |
| M12 | The real run in check 5 exits 0 and reports the three failures with the right categories | `report.json` and `echo "exit: $?"` |

If M12 failed only because of the `dontAsk` and `StructuredOutput` caveat in `exercise.md`, record what you observed and what you changed. Count M12 as met and M10 as a recorded gap.

### Part B must-haves (added 2026-11)

For your `verify_scheduled.py` and `schedule_notes.md`. All must be met.

| # | Item | How to prove it |
|---|---|---|
| M13 | `check_scheduled.py` runs to the end and all 21 lines start with `PASS` | Run it |
| M14 | The verifier counts the TODO comments itself and compares with the run's claim | Check 2o, 2p, 2q. Read `verify`: the facts come from `count_todos` |
| M15 | A missing record and a stale or missing heartbeat each give their own exit code | Checks 2b to 2e |
| M16 | The run's own result is checked first: not JSON, not an object, `is_error` true and no `structured_output` all fail the run | Checks 2g to 2k |
| M17 | `structured_output` is validated against `SCHEMA` before it is indexed | Checks 2l to 2n. No `report["files"]` above the validation |
| M18 | You have seen the verifier fail on a planted fault | Check 2q, and the manual fault injection with exit 13 |
| M19 | `schedule_notes.md` has all four answers: the crontab line, the five questions, two silent-skip reasons and which exit code shows each, and the deterministic versus model-judged split | Read it |
| M20 | Nothing in Part B calls `claude`, reads the `result` text, or holds a key | Search your file |

### Part C must-haves (added 2026-11, deepening)

For your `fleet.py` and `fleet_notes.md`. All must be met.

| # | Item | How to prove it |
|---|---|---|
| M21 | `check_fleet.py` runs to the end and all 32 lines start with `PASS` | Run it |
| M22 | The result is found by `type` (the last `result` event), never by position, and lines that are not JSON objects are skipped | Checks 1a, 1e and 3 `trailing`, `garbage`. Read `parse_stream` |
| M23 | `system/init` is a gate: a non-empty `mcp_server_errors` or `plugin_errors` fails a job whose result says `success` | Check 3 `mcp_error`, `plugin_error` |
| M24 | The command uses `--bare`, `--strict-mcp-config`, `stream-json` with `--verbose`, `dontAsk`, both limits and a `--session-id` you generated | Checks 2a to 2f |
| M25 | Every job's summary carries a session ID, even a job that timed out, and failed jobs still report their cost and subtype | Checks 3k, 3n |
| M26 | At most `max_workers` jobs run at once, results keep the job order, and the jobs really run in parallel | Checks 4a to 4c, 4g |
| M27 | Failed jobs and cost outliers are both alerted, and a missing cost never crashes the code | Checks 4e, 4f |
| M28 | `fleet_notes.md` has all four answers and separates what is documented from your own design | Read it |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Schema | Hand-written, every rule in the R2 tables is enforced by a keyword, no `$schema`, no `format` |
| Q2 | Classification order | Specific endings are tested before the general "exit code or `is_error`" test, and you can say why for each |
| Q3 | Missing keys | Every result key is read with `.get`. The code still gives a sensible answer if `subtype` or `stop_reason` is missing from the real output |
| Q4 | Log line | One line per run on stderr, for failed runs too, with exit code, outcome, subtype, session ID and cost as given |
| Q5 | Clean stdout | Only the final report is ever printed to stdout |
| Q6 | Reasons | Each failure reason says what happened and gives the caller something to act on. For "no JSON" it includes the start of stderr |
| Q7 | Limits chosen with a reason | You can explain your `--max-turns` number by counting turns, and you know your budget is a cap with overshoot |
| Q8 | Sign-in check | `auth status` for the normal route, `ANTHROPIC_API_KEY` presence for bare mode, and the value is never printed |
| Q9 | Structure | Building the command, checking sign-in, classifying the result and running the process are separate functions. `run_triage` never calls `sys.exit` |
| Q10 | Prompt | States the task, defines each category, and tells the model to treat the log as data |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

### Part B quality items (added 2026-11)

Score each 0, 1 or 2. Maximum 6. Part A and Part B together are out of 26.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Check order | You can say why the record comes first, then freshness, then the run's own failure flags, then the schema, then the claim. Each rule sits above the one it would otherwise hide |
| Q12 | Reasons and alerts | Each non-zero reason says what happened and what to look at. A missing record and a stale heartbeat read as alerts, not as crashes |
| Q13 | Honest notes | `schedule_notes.md` says what its checks cannot prove, and separates what is documented from what is your own design (heartbeat, verifier, OS cron). For example, it does not claim the system's cron time zone is known |

For Part B, 6 of 6 with all of M13 to M20 is strong. 3 to 5: re-run the checks and fix the zeros. Below 3: redo lesson sections 3.10 and 3.11 and try again.

### Part C quality items (added 2026-11, deepening)

Score each 0, 1 or 2. Maximum 8. Parts A, B and C together are out of 34.

| # | Item | What "fully" looks like |
|---|---|---|
| Q14 | Check order in `run_job` | You can say why timeout comes first, then the init gate, then "no result", then the general failure test. The init gate sits above the general test because a run with a broken server can still say `success` |
| Q15 | Concurrency choice | `max_workers` is justified from organization rate limits (tokens and requests per minute), not from CPU. You can say which part is documented (limits are organization-level, the docs give per-user planning numbers) and which part is your own design (a pool size, lowering it when `rate_limit` or `overloaded` retries appear) |
| Q16 | Alert design | The cost alert uses a median, not a mean, and you can say why. The multiple is explained as your own choice. A failed run and a costly run are separate alert kinds |
| Q17 | Honest notes | `fleet_notes.md` says the docs give no cap on parallel jobs and no alert recipe, and that the stream key names are unconfirmed for your version until lab step 21 |

For Part C, 8 of 8 with all of M21 to M28 is strong. 4 to 7: re-run the checks and fix the zeros. Below 4: redo lesson sections 3.12, 3.13 and 3.17 to 3.18 and try again.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the classification mixed into the code that runs the process? Then you cannot test it without starting a process. A function that takes the exit code and the stdout text can be tested with plain strings.
- Is the `claude` command hard-coded inside `run_triage`? Then the wrapper cannot be pointed at a stand-in, and every test costs money.
- Can the caller tell a limit hit from bad output without reading the wording of a message? If every failure exits 1, it cannot.
- Is there one place that decides what each ending means, or are `sys.exit` calls scattered through the file?
- Does the code depend on a specific non-zero exit code from `claude`? The docs say only "non-zero". The one stated number is 143, for SIGTERM.
- Does the code require `subtype == "success"` to accept a run? That key is confirmed for the Agent SDK result message only. Compare with your lab notes from step 2.
- Does the run depend on whatever hooks, MCP servers and CLAUDE.md are in the folder? Without `--bare` it does, and they load with no trust dialog. Is bare mode at least available as a switch?
- Is the Claude Code version this script was written for recorded anywhere? Flags and defaults change between versions.
- If you added retries: do they repeat a limit hit, a refusal or a sign-in failure? None of those can pass on a second try with the same settings.
- (Added 2026-11) Part B: does the verifier depend on the same process that ran the schedule? If it is skipped too, nobody is alerted. What runs the verifier, and what runs that?
- (Added 2026-11) Part B: is the heartbeat a separate record from the result, written on failed runs too? A single file lets last night's record look like tonight's.
- (Added 2026-11) Part B: is the schedule on the exact hour, or does a catch-up or late start break an assumption? Is the prompt safe to run twice (idempotent)?
- (Added 2026-11) Part B: could your route survive a sleeping machine? Cloud and GitHub cron do not need your machine. Desktop and `/loop` do.
- (Added 2026-11, deepening) Part C: is the stream parsing mixed into the code that starts the process? A function that takes the stdout text (`parse_stream`) can be tested with plain strings, as check 1 does.
- (Added 2026-11, deepening) Part C: does the fleet runner decide concurrency in one place? Can it be lowered by one number when retries appear?
- (Added 2026-11, deepening) Part C: does the design depend on an interface that is only partly documented? Hand-written `--input-format stream-json` input stays undocumented. A `--permission-prompt-tool` server has a documented return shape that depends on the version, but its input argument names are not documented. Is there a note that says so, a pinned version and a fallback to rules plus `dontAsk`?
- (Added 2026-11, deepening) Part C: the init gate runs after the process has finished. Would a long job that fails the gate at the start have wasted its cost? Streaming the output and failing early (as lesson 5, Part 6 does) saves it, at the price of more code.
- (Added 2026-11, deepening) Part C: what runs the fleet alerts, and what alerts if that is skipped?

### Code

- `data["structured_output"]`, `data["subtype"]` or `data["is_error"]` with no test that the key exists.
- The exit code is tested, and the function returns, before stdout is parsed. The subtype, session ID and cost of a failed run are then lost.
- `json.loads` succeeded and the code assumes it got a dictionary. A string or a list is valid JSON too.
- `subprocess.run` with no `timeout`, or a `TimeoutExpired` that is not caught.
- The general failure test placed above the limit test or the refusal test, so that those endings are reported as plain "failed".
- The presence test for `structured_output` placed above the `is_error` test, so that an error result with data in it is accepted.
- A regular expression or a string split applied to `result`.
- A numeric flag value passed as an `int` or `float`. Every item in the command list must be a string.
- The log line printed with `print(...)` and no `file=sys.stderr`, so it lands in stdout and breaks the next program in a pipe.
- A `$schema` line left in `SCHEMA` out of habit from topic 1.3.
- (Added 2026-11) Part B: `report["files"]` or `report["total"]` read before the schema validation, so a bad shape crashes the verifier.
- (Added 2026-11) Part B: a naive time compared with a timezone-aware one, or the clock read inside `verify` so it cannot be tested.
- (Added 2026-11) Part B: `claimed` built from a list with duplicate paths, which a dictionary hides. Is uniqueness tested?
- (Added 2026-11) Part B: a heartbeat parsed from the first line, not the last, or an exception from a blank last line.
- (Added 2026-11, deepening) Part C: the last line of stdout taken as the result. A trailing notification then gives empty cost and turns with no error (debug Part 3, symptom 6).
- (Added 2026-11, deepening) Part C: `init` or `result` used without a `None` test, or `init["mcp_server_errors"]` indexed when the key is omitted if there are none. Use `.get`.
- (Added 2026-11, deepening) Part C: the median taken over costs that include `None`, or a mean used so that one runaway job hides itself.
- (Added 2026-11, deepening) Part C: a thread-unsafe shared list or counter updated from the workers. `map` returns the results in order, so none is needed.
- (Added 2026-11, deepening) Part C: a `subprocess.run` with no `timeout`, so a hung job holds a worker for good and the pool stalls.

### Security

- The key or token passed on the command line, written to a file, or printed. Check the reason strings too: does any of them include an environment value?
- `bypassPermissions` used to "make it work". The docs keep that mode for isolated environments.
- Tools allowed that the task does not need. The log arrives by stdin, so no file or shell tool is needed. Does your command still allow `Read` or `Bash`?
- A belief that `--allowedTools` limits which tools exist. It only says which run without prompting.
- The build log treated as trusted. It can hold any text, including text that looks like instructions. What stops such a line from causing an action? (Here: no call that needs approval can run, and the output is validated. Say so, and say what that does not cover.)
- The model's output trusted because Claude Code validated it. Your own validation is the one your code controls. A valid shape is still not a correct answer.
- A reason string or log line that echoes the model's output or a large piece of stderr into your logs.
- No size limit of your own on the input. Piped stdin is capped at 10MB by Claude Code, but a log far smaller than that can still be expensive to send.
- (Added 2026-11) Part B: the verdict taken from Claude's words (`OK`, "all tests pass", a History-style Succeeded). A model-judged check is the only gate. Is there a deterministic one?
- (Added 2026-11) Part B: no named person or branch rule for sign-off. A scheduled write task with no rule that stops pushes to `main` is a gap, and a saved prompt cannot give consent for extra actions.
- (Added 2026-11) Part B: the scheduled run reaches more than it needs. Which tools, connectors and network hosts could it use? Were unneeded connectors removed, and is the environment's key only in an environment variable or a secret?
- (Added 2026-11) Part B: reasons or logs that copy the model's output or a key into more places. The verifier's reason string echoes claimed values, which is harmless for synthetic data only.
- (Added 2026-11) Part B: a Stop hook relied on alone as the gate. It stops blocking after eight stops in a row, and `--bare` skips it.
- (Added 2026-11, deepening) Part C: a job that reads other people's text (issues, pull requests, web pages) while it holds a key and has open network. Name the three legs and remove one. Is the repository's `.mcp.json` kept out (`--strict-mcp-config`, `--bare`)?
- (Added 2026-11, deepening) Part C: one shared API key for every job type. The lesson's advice is one key per job type from its own workspace with its own spend limit.
- (Added 2026-11, deepening) Part C: telemetry content flags (`OTEL_LOG_USER_PROMPTS`, `OTEL_LOG_TOOL_CONTENT`) turned on, which puts prompts and tool data into the monitoring system.
- (Added 2026-11, deepening) Part C: a session ID, key or prompt text copied into alert messages that go to a public channel.
- (Added 2026-11, deepening) Part C: `bypassPermissions` or `--permission-prompt-tool` used to "get past" denials. A host that decides on its own, with a contract that changed between versions and argument names you have not confirmed on your version, is a larger risk than a short allow list.

### Performance (cost and speed)

- No turn limit, or one so high that it limits nothing in practice.
- A turn limit so low that every real run ends with `error_max_turns` after paying for the turns it used.
- No budget, or a budget with no headroom thinking: spend can pass the cap by up to the cost of the last response.
- No wall-clock timeout. Neither `--max-turns` nor `--max-budget-usd` limits time.
- The sign-in check or the empty-input check done after the model run, where it saves nothing.
- The whole log sent when only the failure section is needed. Everything on stdin is paid for as input.
- Decisions made from `total_cost_usd` as if it were billing data. It is a client-side estimate.
- A resumed session assumed to share one budget. `--max-budget-usd` does not count totals restored from earlier runs.
- Not using `--bare` in a pipeline, so each run spends start-up time discovering extras it does not need.
- (Added 2026-11) Part B: a schedule more frequent than the work needs. Cloud tasks have a one-hour minimum and cloud limits per hour and per account. A re-run or catch-up run can repeat cost if the prompt is not idempotent.
- (Added 2026-11) Part B: a verifier that re-runs a slow test suite every minute, or has no timeout around it.
- (Added 2026-11) Part B: no spend limit on the scheduled run. Every night repeats the cost, so `--max-turns`, `--max-budget-usd` and a workflow timeout matter more, not less.
- (Added 2026-11) Part B: a `--bare` run chosen for speed while the work needs a hook, or the reverse.
- (Added 2026-11, deepening) Part C: a pool sized from CPU count. The limit that matters is the organization's tokens and requests per minute, which all jobs share.
- (Added 2026-11, deepening) Part C: no reaction to `rate_limit` or `overloaded` retries. Claude Code already retries up to 10 times with backoff, so more retries of your own multiply the load.
- (Added 2026-11, deepening) Part C: a subagent fan-out inside each job on top of the job pool. The hosting page warns that large parallel fan-outs can hit rate limits.
- (Added 2026-11, deepening) Part C: telemetry from short jobs lost because the export interval is longer than the job, or because the job was killed (SIGTERM) instead of ending cleanly.
- (Added 2026-11, deepening) Part C: the median recomputed over a history that grows without bound, or a baseline that includes the failed runs it should detect.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
