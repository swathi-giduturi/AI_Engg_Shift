# 3.5 Interview questions — scripted runs

Five questions an interviewer may ask for an agent engineering role. They map to JD line R4 (integrate Claude Code into CI/CD pipelines). (Added 2026-11: questions 6 and 7 cover scheduled runs and checking unattended work. Added 2026-11, deepening: questions 8 to 11 are senior level and cover security of unattended runs, fleet observability and cost, gating on a stream, and permission hosts.)

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my triage wrapper I ..." is stronger than a general statement.

---

## Question 1 — You run Claude Code as a step in a pipeline. How does the pipeline know whether the step worked?

*The interviewer may follow up with: "The process exited 0. Are you done?"*

**A strong answer contains**

- The run is `claude -p` with `--output-format json`, so stdout is one JSON object the script can parse.
- Three checks, not one. The exit code: 0 on success, non-zero when the run fails. Then `is_error` and `subtype` on the result. Then that `structured_output` is present.
- What each check catches that the others miss. A bad flag fails on stderr before the run starts, with no JSON at all. A `success` subtype can still have `is_error` true, for example after an API error or a refusal on the final request. A run can end without valid data, and then the field is simply absent.
- The result subtypes by name: `success`, `error_max_turns`, `error_max_budget_usd`, `error_during_execution`, `error_max_structured_output_retries`.
- Parse stdout before giving up on a non-zero exit code. A failure inside the run is printed as the result on stdout, and even a failed result carries the session ID and the cost.
- The wrapper turns this into its own exit code, so the pipeline step fails when the run fails. Distinct codes for distinct causes, if the pipeline should react differently.
- Honesty about what is not documented: the docs say only "non-zero" for failures, so the code does not depend on specific exit numbers.

**A common weak answer**

"I check the exit code, and if it's zero I use the output." This misses every failure that hides behind exit code 0 and a `success` subtype. An interviewer hears someone who has run the command by hand and never had it fail unattended.

---

## Question 2 — Nobody is at the keyboard to approve a tool call. How do you handle permissions in an unattended run?

**A strong answer contains**

- What happens by default: in a `-p` run with no permission mode set (v2.1.302 or later), a call that needs approval is denied, not held for a person.
- So the approvals are decided in advance. A small, explicit allow list with `--allowedTools`, in the same rule format as the settings file, such as `Bash(npm test)`.
- `--permission-mode dontAsk` to make the rule explicit: anything that would prompt is denied, and allowed calls still run. The docs recommend it for CI.
- The details that catch people. `--allowedTools` does not restrict which tools exist. `--tools` and `--disallowedTools` do that. The space before `*` matters: `Bash(git diff *)` against `Bash(git diff*)`.
- `bypassPermissions` only in an isolated environment such as a container, and an allow list is preferred even there.
- Reduce what the run needs in the first place. For example, pass the input by stdin so that no file tool is needed at all.
- How you would notice a denial: the task is not done and the result says so. With `--permission-prompts none` (v2.1.259 or later) the denied calls are listed in `permission_denials`.
- For runs that edit files: a throwaway working directory or a container.

**A common weak answer**

"I use `--permission-mode bypassPermissions` so it doesn't get stuck." This removes the guardrail to solve a problem that does not exist: the run does not get stuck, it gets a denial. A second weak answer is "I list the tools in `--allowedTools`, so it can only use those", which shows the candidate thinks an allow list is a restriction.

---

## Question 3 — Your script needs data from the run, not prose. How do you get it reliably?

**A strong answer contains**

- `--json-schema` together with `--output-format json`. The validated data arrives in `structured_output`, separate from the free-text `result`.
- What happens inside: Claude Code adds a `StructuredOutput` tool, the agent calls it, the output is validated, and the agent is re-prompted on a mismatch. Too many mismatches end the run with `error_max_structured_output_retries`.
- Read the data from `structured_output` on the result. Not from the tool call, and never by parsing the `result` text with regular expressions.
- Check that the field is present before using it. A run that ends without valid data has no such field.
- The limits of the validation: `format` is an annotation and is not enforced. Validation is draft-07, so a schema that declares a newer draft is rejected (documented for the Agent SDK; check the CLI flag on your version, as in lab step 4b). An invalid schema stops the run with an error before it starts.
- Validate again in your own code, because the output is still untrusted input.
- A valid shape is not a correct answer. The schema cannot tell you that the values are true.
- A concrete schema from your own work, and one thing it could not catch.

**A common weak answer**

"I tell it in the prompt to reply in JSON and then I `json.loads` the result." This depends on the wording of a text answer and breaks when the model adds a sentence around the JSON. It also gives no shape guarantee. A second weak answer is "the schema guarantees the output is correct", which confuses shape with truth.

---

## Question 4 — How do you stop an unattended agent run from costing too much or running forever? And what do you retry?

**A strong answer contains**

- Three separate stops, because each covers something the others do not. `--max-turns` limits loop passes, and has no default. `--max-budget-usd` limits estimated spend. A wall-clock timeout around the process limits time, which neither flag does.
- How to pick the turn limit: one turn per pass with tool calls, plus one for the final reply. Too low, and the run ends with `error_max_turns` after paying for the turns it used.
- The budget is a cap with overshoot: spend can pass it by up to the cost of the last response, plus running subagents. A resumed session gets a fresh budget, while the reported cost is the whole conversation's total.
- `total_cost_usd` is a client-side estimate, not billing data. Log it for every run, including failed ones, with the session ID, exit code and subtype. Never log the key.
- Retries: only failures likely to pass next time, such as a rate limit, an overloaded model or a network fault. Never retry `error_max_turns` with the same limits, or `error_max_budget_usd`. Both repeat the cost.
- `--fallback-model` for an overloaded or unavailable primary model.
- Stopping a run: SIGTERM ends it with exit code 143 and no result recorded. Send SIGINT first so the turn ends cleanly.

**A common weak answer**

"I set a max turns." One stop out of three, with no mention of how the number was chosen or what the result looks like when it is hit. A second weak answer is "I wrap it in a retry loop with backoff", which retries limit hits and refusals and multiplies the bill.

---

## Question 5 — Your scripted run works on your laptop and behaves differently on the build machine. Why might that be, and how do you make it repeatable?

**A strong answer contains**

- Without `--bare`, print mode loads what it finds on the machine: CLAUDE.md, hooks, skills, custom commands, subagents, plugins, MCP servers, auto memory. Two machines have different extras, so they behave differently. Allow rules from user settings merge in too.
- `--bare` skips that discovery. The docs call it the recommended mode for scripted and SDK calls. Claude keeps the Bash, file read and file edit tools.
- The cost of `--bare`: CLAUDE.md is not loaded, so pass the instructions another way, for example `--append-system-prompt`. And sign-in changes: only `ANTHROPIC_API_KEY` or an `apiKeyHelper`. `CLAUDE_CODE_OAUTH_TOKEN` and saved logins are not read.
- The sign-in itself can differ. In `-p` mode an `ANTHROPIC_API_KEY` in the environment is always used when present, so a stray key changes who is charged.
- The trust point: without `--bare`, hooks in `.claude/settings.json` and servers in `.mcp.json` run even in a folder you never trusted, with no dialog. That matters when the pipeline checks out code written by others.
- Version drift. The interface is still changing: the `-p` default permission mode changed in v2.1.302, and `--permission-prompts` arrived in v2.1.259. Pin the version and re-check the flags when you upgrade.
- Replayability: prompts kept in files under version control, and context passed by stdin.

**A common weak answer**

"It's probably a different model version or the model being non-deterministic." That may be part of it, but it skips the causes the engineer controls: what the machine loads, which sign-in is used, and which Claude Code version is installed. An interviewer hears someone who cannot yet separate environment problems from model behaviour.

---

## Question 6 (added 2026-11) — Your nightly agent job did nothing for a week and nobody noticed. How do you design so that cannot happen?

*The interviewer may follow up with: "The dashboard showed green the whole time."*

**A strong answer contains**

- A skipped or empty run looks the same as a quiet night. So every run, failures included, writes a record and a heartbeat, and a separate check alerts when the record is missing or old.
- Concrete causes of silent skips: a sleeping computer for Desktop tasks (with one catch-up run for the most recently missed time within seven days), `/loop` needing an open idle session and expiring after 30 days, a cloud task whose GitHub connection expired (it skips for up to 72 hours, then turns off), a GitHub schedule disabled after 60 days without repository activity, and plan or run limits.
- A History row or workflow status says how the session ended, not whether the work was done. Read the transcript, and check the output.
- Choose the route by where the files live and whether the machine is on. Cloud or GitHub Actions for unattended work, not `/loop`.
- Time details: a run on the hour can start several minutes late, so schedule a few minutes past, and a raw cloud cron expression is UTC unless it starts with `CRON_TZ=`.
- Design the prompt so a re-run or catch-up run does no harm, and put timing guards in the prompt.
- Watch the first few runs before trusting it, and own that the heartbeat and verifier design is your own, not documented.
- An example from your lab: the heartbeat line from a failed run, and the alert on a missing log.

**A common weak answer**

"I'd get an email if it fails." A skipped run does not fail, so no email is sent. The answer also trusts a status that only says the session ended.

---

## Question 7 (added 2026-11) — An agent finished a task while nobody watched. How do you decide whether to trust the result?

*The interviewer may follow up with: "It said all tests pass."*

**A strong answer contains**

- "All tests pass" on its own tells you very little, and for a session you did not watch it is the only evidence you have. Ask for the command it ran and its output, then do not stop there.
- Give the run a check that returns pass or fail before it starts (tests, a build's exit code, a linter, a diff against a fixture), because Claude stops when the work looks done.
- The ladder from loosest to strictest: say so in the prompt, `/goal` (a separate model checks), a `Stop` hook (your script, exit 2 sends it back to work), and review by something that did not write the code. The hook has an eight-block cap, and `--bare` skips it.
- A separate verifier, as ordinary code, that reads the run's JSON and re-runs the tests or re-counts the facts itself, and exits non-zero on a mismatch. A claim is not evidence.
- Test the checker: plant a failing test and confirm the verifier fails. A verifier that never failed is unproven.
- Deterministic versus model-judged. Tests, hooks, deny rules, turn and budget limits, CI and branch protection hold regardless of what the model says. Prompts, CLAUDE.md, the auto-mode classifier and Claude's summary are model decisions. `deny` rules hold in every mode.
- The five questions: what done looks like, can it check itself, what can it touch, what stops it, and where the result goes and who signs off. A person approves the merge or deploy.
- Limits: a valid, passing check still does not prove the check is the right one.

**A common weak answer**

"I ask Claude to confirm that the tests pass, and I read its summary." That is a model-judged check used as the only gate. A second weak answer is "I use auto mode, so it's safe", when auto mode reduces prompts but does not guarantee safety.

---

## Question 8 (added 2026-11, deepening, senior) — You are asked to run agents unattended against content written by strangers: issues, pull requests, web pages. Walk me through your security design and where it stops working.

*The interviewer may follow up with: "The model is told to ignore instructions in the text. Is that enough?"*

**A strong answer contains**

- The threat is stated in the docs' words: unintended actions from prompt injection (instructions embedded in content) or model error, and with nobody watching, nobody can refuse.
- Defence in depth, not one wall. Controls enforced outside the model are trusted more than a prompt: deny rules, tests, turn and budget limits, a container, a proxy. The prompt and the auto-mode classifier are model decisions, and auto mode "reduces permission prompts but does not guarantee safety".
- Three questions for every job: can it read private data, can it see untrusted text, can it send data out? Remove at least one, and prefer the third (no direct network, a proxy with a domain allowlist, credentials injected by the proxy), because the docs show it as enforced outside the model. Own that this framing is advice, not a documented rule.
- Concrete least privilege: read-only mount of only the needed directories, no `~/.ssh` or `~/.aws`, capabilities dropped, `no-new-privileges`, `--read-only` with small `--tmpfs`, memory, CPU and pid limits, a non-root user. One key per job type from its own workspace with its own spend limit, and a repository-scoped GitHub token.
- Keeping repository content out: a `-p` run shows no trust dialog and no per-server prompt, and a repository's hooks and `.mcp.json` run, so use `--bare` and `--strict-mcp-config`. `--restricted` for an evaluation harness on a shared machine.
- Honest holes: an allowlisted domain can still receive stolen data; with no TLS inspection domain fronting may pass; some programs ignore proxy variables (Node.js `fetch()` unless `NODE_USE_ENV_PROXY=1` on Node 24 or later); a read-only mount still exposes `.env`, `.npmrc` and `*.pem` inside it; containers share the host kernel; "no system is completely immune".
- Triggers: the GitHub trigger starts a paid session per event on text written by others, so filter by author, label and draft state, and use it only on repositories you trust.
- A person approves the merge or deploy.

**A common weak answer**

"I'd tell the model in the system prompt to ignore instructions in the issue text." That is a model-judged control used as the only gate. A second weak answer is "I run it in Docker, so it's safe", which ignores the open network, the mounted credentials and the shared kernel.

---

## Question 9 (added 2026-11, deepening, senior) — You run 20 Claude Code jobs a night across several teams. How do you know when one failed, got expensive or was never started, and how do you keep them from starving each other?

*The interviewer may follow up with: "Where does the cost number come from, and can you bill a team with it?"*

**A strong answer contains**

- Three layers. Per run: parse the result, log `session_id`, exit code, subtype, `total_cost_usd`, `num_turns` for every run including failed ones. Fleet: OpenTelemetry with `CLAUDE_CODE_ENABLE_TELEMETRY=1`, exporters chosen, `OTEL_SERVICE_NAME` and resource attributes to tag jobs, metrics such as `claude_code.cost.usage` and `claude_code.token.usage`, events such as `claude_code.api_error`. Absence: a heartbeat and a check that alerts when it is missing.
- Cost sources and their trust: `total_cost_usd` is a client-side estimate from a bundled price table, not billing data. The metric streams near real time. Billing truth is the Console Cost page and workspace spend limits, the Analytics API (Admin key), or the cloud bill. Do not bill from the estimate.
- Why short jobs lose telemetry: batching, default intervals of 60 seconds and 5 seconds, a flush only on clean exit, so a SIGTERM loses data. Set the intervals to 1000, send SIGINT first, and turn on `CLAUDE_CODE_OTEL_DIAG_STDERR=1` while setting up because failures are silent. Watch metric cardinality (the session ID switch is on by default).
- Alerts that are the candidate's own design, said as such: cost or turns against a rolling median, any non-success subtype or `is_error`, a missing heartbeat, sign-in expiry via `claude auth status --text` from a daily check. The docs give no alert recipe.
- Starvation: Console limits are organization-level and shared, and the Claude Code workspace counts toward them. A separate workspace per job type with its own rate and spend limit protects other workloads. A worker pool sized from tokens and requests per minute, not CPU, lowered when `rate_limit` or `overloaded` retries show up. Claude Code already retries up to 10 times with backoff, so adding retries multiplies the load. Subagent fan-out can hit rate limits too. Memory per agent (about 1 GiB as a starting point, measured by peak use) caps jobs per host.
- Distinct failure classes and which are never retried: limit hits and broken config repeat the cost.
- A trace joined to the caller's trace through `TRACEPARENT`, if the fleet already has tracing, and that traces are beta.

**A common weak answer**

"I'd look at the Anthropic bill at the end of the month." No per-run signal, no way to catch a skipped job, and no protection against one runaway job. A second weak answer is "I'd add retries with backoff for rate limits", when the tool already retries and the problem is shared capacity.

---

## Question 10 (added 2026-11, deepening, senior) — You gate a pipeline on a streamed Claude Code run. What do you read, in what order, and which parts of the interface do you refuse to depend on?

*The interviewer may follow up with: "The docs don't say what stdin should look like for streaming input. Do you build on it anyway?"*

**A strong answer contains**

- `--output-format stream-json` needs `--verbose`. Events are one JSON object per line. Skip lines that are not JSON objects.
- Find the `result` by `type`, never by position, because a message such as a task notification can follow it. Keep the last one. Read keys with `.get`. A slow reader is waited for, capped at 30 seconds.
- Gate on `system/init`: `mcp_server_errors` and `plugin_errors` fail the job even when the result says `success`, because an invalid MCP entry is skipped with the run exiting cleanly. `mcp_servers[].status` shows `pending`. The `capabilities` array is for feature detection, not version comparison.
- Then the three checks on the result: process exit code, `is_error` and `subtype`, `structured_output` present. `permission_denials` lists denied calls. `system/api_retry` events show retries and their causes.
- Own the unknowns. The stdin line shape for `--input-format stream-json` is undocumented for the CLI (a docs-gap issue was closed "not planned"). The Agent SDK shows a user-message shape, but nothing says the CLI takes it. The argument names Claude Code passes to a `--permission-prompt-tool` tool are not documented in the pages read. Whether the plain `json` object equals the stream result message is unconfirmed. How `--verbose` changes plain `json` output is not stated.
- What to do about unknowns: capture one real exchange and compare keys, pin the Claude Code version, keep the undocumented part small, and prefer the Agent SDK when you need two-way streaming (topic 6.1). For permissions prefer rules plus `dontAsk`, or `--permission-prompts none`, over a hand-written host.
- Trade-off: reading the stream after the run is simpler, and reading it live lets you kill a job that fails the init gate before it spends money (a hard kill leaves no result and loses telemetry).
- A planted-fault test of the reader: feed it a trailing notification, a garbage line and a broken-init stream and see it fail.

**A common weak answer**

"I take the last line, parse it, and check `is_error`." Position instead of type, and no init gate. An interviewer hears someone who has never seen a trailing event or a silently skipped server. A second weak answer is "I'd write the stdin JSON based on the SDK docs and ship it", which builds production behaviour on a guess.

---

## Question 11 (added 2026-11, deepening, senior) — A job needs a program, not a rule, to decide some permission requests. How do you design it, and when do you refuse?

*The interviewer may follow up with: "What happens if the decision service is down?"*

**A strong answer contains**

- Decision order first: deny rules, the permission mode and allow rules can decide a call before any host is asked, and in `dontAsk` mode the host is not called. So most calls never reach it. Make the allow list narrow and use deny rules, which hold in every mode.
- The options: `--permission-prompt-tool mcp__<server>__<tool>` in the CLI, a `canUseTool` callback in the SDK, a `PreToolUse` hook that returns `defer` if a person may take longer than the process can stay running, and `PermissionRequest` hooks.
- Failure modes: the named tool is missing, so the run exits 1 on the first tool call (check `claude mcp list`, the name, `MCP_TIMEOUT`); the host is slow or down, and by default the run waits, so wrap it in a wall-clock timeout; `--permission-prompts none` or `permissions.denyInsteadOfPrompting` turn unresolved requests into denials, which is the safe default for unattended jobs.
- Limits: the host cannot approve an MCP tool marked as needing user interaction (an allow becomes a deny). The MCP tool's return contract is documented but has a version trap: it returns one text block with `{"behavior":"allow"}` or `{"behavior":"deny","message":...}`, an allow needed `updatedInput: {}` from v2.1.86 through v2.1.206, and a `structuredContent` added by the MCP library turns the answer into a deny.
- Refusal: do not build it on a contract that changed between versions, with undocumented input argument names, for a job that does not need it. Prefer rules plus `dontAsk`. If you build it, keep it in a container, log every decision with the request, and fail closed (deny) when the service is unreachable.
- Saved prompts and scheduled tasks cannot give consent for actions: a saved prompt is not live user input. A cloud run can stall on a prompt until someone answers, which is not the `-p` behaviour.

**A common weak answer**

"I'd write a permission server that always says yes so the job doesn't get stuck." That removes the control and builds on a contract that changed between versions, with undocumented input argument names. A second weak answer is "if the service is down, allow", which fails open.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
