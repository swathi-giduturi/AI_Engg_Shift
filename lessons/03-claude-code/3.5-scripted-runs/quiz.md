# 3.5 Quiz — scripted runs

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run. (Added 2026-11: three more questions, 11 to 13, follow question 10. Added 2026-11, deepening: six more, 14 to 19.)

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer. (Added 2026-11: also get 2 of the 3 added questions, 11 to 13, right in full sentences.) (Added 2026-11, deepening: also get 4 of the 6 questions 14 to 19 right in full sentences.)

---

## Questions

**1. (easy)** Which flag runs Claude Code in print mode? Name the three values of `--output-format` and say which is the default.

**2. (easy)** A run used `--output-format json` and `--json-schema`. Name the field that holds each of these: the text answer, the session ID, the estimated cost, the validated data.

**3. (easy)** Two runs fail. Run A used a flag that does not exist. Run B had no valid sign-in. For each, say where the error text appears (stdout or stderr), and what the two runs have in common.

**4. (easy)** True or false: "`--allowedTools "Read"` means Claude can use only the Read tool." Explain, and name the flag or flags that do restrict the tool set.

**5. (medium)** A script passes `--allowedTools "Bash(git diff*)"`. What does this rule allow that the author probably did not intend? Write the correct rule.

**6. (medium)** A nightly wrapper crashes on some runs with `KeyError: 'structured_output'`. On those runs the exit code was 0 and the subtype was `success`. Explain how that can happen, and give the fix.

**7. (medium)** A task needs three passes with tool calls before Claude can answer. The script sets `--max-turns 3` and passes no schema. What happens, what does the result look like, and what is the smallest limit that can work? Then say what changes if the script also passes `--json-schema`.

**8. (medium)** A script works on your laptop. You add `--bare` and it fails to sign in, although `CLAUDE_CODE_OAUTH_TOKEN` is set. Why? Name one other thing that stops working, or stops loading, when you add `--bare`.

**9. (hard)** You pass this schema with `--json-schema`:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {"owner_email": {"type": "string", "format": "email"}},
  "required": ["owner_email"]
}
```

Name two problems. For the first, the docs only say what the Agent SDK does, so say what the docs say and answer for the CLI flag from your own notes of lab step 4b. Then suppose the run succeeds after you fix them and `structured_output` passes validation. What does that still not tell you?

**10. (hard)** Step 1 of a pipeline runs `claude -p ... --max-budget-usd 1.00` and saves the session ID. Step 2 runs `claude -p ... --resume "$session_id" --max-budget-usd 1.00`. The result of step 2 shows `total_cost_usd` of `1.80`. A colleague says the spend limit is broken. Give three facts that explain the number, and say what you should not use this number for.

### Added 2026-11 — scheduled runs and checking unattended work (questions 11 to 13)

**11. (medium)** A teammate plans a nightly migration job: `/loop` in a terminal, pushing straight to `main`, with the check "Claude replies OK". Name three things wrong with this plan, and say which scheduling route you would use instead for work that must run with the laptop closed.

**12. (hard)** A cloud scheduled task's History shows Succeeded every day this week. On Friday you find the report is empty and nothing was pushed. Explain how that can happen, where you would look, and what separate check would tell you on the day.

**13. (hard)** You add a `Stop` hook that runs the tests and exits 2 on failure. You also run the job with `--bare`, and sometimes it ends with the tests red. Give two separate reasons the red tests can survive. Then say what you would add so the hook is not the only gate.

### Added 2026-11, deepening — streams, MCP and prompt flags, permission hosts, least privilege, fleets (questions 14 to 19)

**14. (medium)** A reader takes the last line of a `stream-json` run as the result. On some nights its cost and turn counts are empty, yet nothing fails. Explain why, give the fix, and say what the docs say about a slow reader.

**15. (medium)** A job passes `--mcp-config` with one entry that has `"url"` but no `type`. The run exits 0 and its result says `success`, but the tool never ran. Why did nothing fail? Which event and key would show it? Which flag makes sure only the servers you name can load?

**16. (hard)** Name three different things that can happen when a `claude -p` run uses `--permission-prompt-tool`: one when the named tool does not exist, one when the host is slow, and one when you add `--permission-prompts none`. Then say what the lesson could not verify about this flag.

**17. (hard)** You edit a prompt file passed with `--append-system-prompt-file` and resume a job with `--resume`. The behaviour does not change. Give the cause and two ways to get the new prompt. Then say why an append flag is usually safer than `--system-prompt` for a coding job.

**18. (hard)** A nightly job reads issue bodies from a public repository. It has an API key in its environment and unrestricted network. Name the three legs of the risk, say which one you would remove first and why, and give one thing that control still cannot stop. Name two controls from the lesson's container sample.

**19. (hard)** You run 20 `claude -p` jobs a night. Say where you get the cost number for one run, for the fleet and for billing, why a 20-second job may send no telemetry, what you would set to fix that, and one rule for sizing a worker pool. Say which parts of your answer are documented and which are your own design.

---
---

## Answers

**1.** `-p` (or `--print`). The values are `text`, `json` and `stream-json`. `text` is the default. `json` gives one structured JSON object. `stream-json` gives newline-delimited JSON, one object per line, as the run goes. — Lesson 3.2 and 3.3.

**2.** `result`, `session_id`, `total_cost_usd`, `structured_output`. The validated data is in its own field. It is not inside `result`. — Lesson 3.3 and 3.4.

**3.** Run A: an invalid flag is reported on stderr before the run starts, so there is nothing useful on stdout. Run B: a failure inside the run, such as missing authentication, is printed as the result on stdout. What they have in common: both exit with a non-zero code. This is why a wrapper should parse stdout before it gives up, and include stderr in its message when stdout has no JSON. — Lesson 3.5 and section 5, Part 2.

**4.** False. `--allowedTools` lists the tools that run without prompting. It does not restrict which tools exist, so Claude can still try others. Those calls are then decided by the permission mode: in a scripted run, a call that needs approval is denied. To restrict the tool set, use `--tools`. To remove or deny specific tools, use `--disallowedTools`: a bare name such as `"Edit"` removes the tool from Claude's context, and a scoped rule such as `Bash(rm *)` denies only matching calls. — Lesson 3.7 and mistake 8.

**5.** With no space before `*`, the rule also matches commands that merely start with the same letters, such as `git diff-index`. The correct rule is `Bash(git diff *)`, with a space. It matches `git diff` with or without arguments. — Lesson 3.7 and mistake 9.

**6.** If a run ends without valid structured output, for example because Claude declined, the response has no `structured_output` field at all. A `success` subtype does not by itself mean there is an answer, and exit code 0 does not either. The fix is to test `"structured_output" in data` before reading it, and to treat its absence as a failed run with a clear reason. Also check `is_error`, which can be true on `success`. Do not replace the field with an empty default, because that hides the failure. — Lesson 3.4, 3.5 and mistakes 1 and 2.

**7.** Count one turn for each pass with tool calls, plus one for the final text-only reply. Three passes use all three turns, so there is no turn left for the answer. The run ends with subtype `error_max_turns`, a non-zero exit code, and no `result`. It still carries `session_id` and `total_cost_usd`, so you paid for three turns and got nothing. With no schema, the smallest limit that can work is 4: three tool passes plus one final reply. With `--json-schema`, the agent returns its answer by calling the `StructuredOutput` tool, and how that call counts toward `--max-turns` was not verified. So say the minimum is "tool passes plus one final reply, possibly plus one for StructuredOutput", which is 4 or 5 here. In practice leave more room than the minimum. — Lesson 3.6 and mistake 6.

**8.** Bare mode does not read OAuth credentials, the keychain or `CLAUDE_CODE_OAUTH_TOKEN`. It signs in only with `ANTHROPIC_API_KEY`, or with an `apiKeyHelper` in the `--settings` JSON. Other things that stop loading: CLAUDE.md, hooks, skills, custom commands, subagents, plugins, MCP servers and auto memory. So instructions you relied on from CLAUDE.md are gone and must be passed another way, for example with `--append-system-prompt`. Background tasks are also off in bare mode. — Lesson 3.8, 3.9 and mistake 10.

**9.** Problem one: the schema declares draft 2020-12. The Agent SDK docs say validation uses JSON Schema draft-07 and that schemas declaring a newer version are rejected. That is documented for the SDK only. Whether the `--json-schema` CLI flag rejects it is something you checked in lab step 4b, so answer from your own notes. Either way, remove the `$schema` line, because it is the safe choice. Problem two: `format` is accepted but treated as an annotation. It is not enforced, so `owner_email` can come back holding something that is not an email address. Validate that value yourself after the run. What a passing validation still does not tell you: that the answer is correct. Validation checks the shape, a string under the right name. It does not check that the address is the real owner's. A valid shape is not a correct answer. — Lesson 3.4, section 7 and mistake 12.

**10.** Three facts:

- With `--resume`, the reported cost is the whole conversation's total, earlier runs included. So `1.80` is step 1 plus step 2.
- `--max-budget-usd` does not count totals restored from earlier runs. Step 2 got a fresh budget of `1.00`. Two capped steps on one session can cost up to about two caps.
- The cap is not exact. Spend can pass it by up to the cost of the last response, plus any running subagents.

So the limit is working as documented. What not to do with the number: `total_cost_usd` is a client-side estimate from a price table bundled when Claude Code was built. It is not billing data. Do not bill anyone or make financial decisions from it. — Lesson section 6 (Cost) and section 7.

**11. (added 2026-11)** Any three of these. `/loop` is session-scoped: it fires only while Claude Code is running and idle, there is no catch-up, and recurring tasks expire after 30 days (7 before v2.1.330), so the job stops when the terminal closes and silently ends later. Pushing to `main` with no branch rule means no person reviews the change; use a branch rule the task cannot bypass and let a person merge (cloud tasks push to `claude/` branches). "Claude replies OK" is a claim, not evidence; use a check that returns pass or fail, such as tests, plus an independent verifier. There is no stated limit, so add `--max-turns` and `--max-budget-usd`. For work that must run with the laptop closed, use a cloud scheduled task (or GitHub Actions cron). Desktop tasks need the app open and the computer awake. — Lesson 3.10, 3.11, mistakes 16, 15 and 19.

**12. (added 2026-11)** The History row says how the session ended, not whether Claude completed the work. Succeeded means the session ran to the end. Blocked network requests and unfinished work show in the transcript, not on the row. So you open the run and read its transcript. On v2.1.227 or later you can also ask `/schedule why did my nightly review do nothing this morning?` and Claude reads the run's log. The separate check: have each run write a result and a heartbeat that a verifier you control reads, re-count or re-run the facts independently, and alert on a missing or stale record. The lesson notes there is no documented machine-readable result for `/schedule` runs. For a verdict a script can read, use a run you control, such as `claude -p` or GitHub Actions, writing a result file. A prompt that does not say what success looks like (mistake 17) makes this worse. — Lesson 3.11, section 4 (checking a cloud run), mistakes 15 and 20.

**13. (added 2026-11)** Reason one: `--bare` skips hooks, including hooks passed with `--settings`, so the hook never ran. The fix is to drop `--bare` for that run (the sign-in options then widen again). Reason two: even when the hook runs, if it blocks eight stops in a row with no tool call between them, Claude Code overrides the next block and ends the turn. `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` raises the cap. So add a separate verifier that re-runs the tests after the run and fails the job, plus a person signing off on the merge. Hooks, tests, CI and branch protection are enforced by the harness or by people. Claude's summary is a model decision. — Lesson 3.11 and mistake 21.

**14. (added 2026-11, deepening)** A stream holds several kinds of event, and a message such as a task notification can follow a result and start another turn. On those nights the last line is the notification, which has no cost, no turn count and no `is_error`. The reader's `.get` calls return `None`, the exit code is 0, so it reports success with empty numbers. The fix: parse every line, skip lines that are not JSON objects, and keep the event whose `type` is `result` (the last one if there is more than one). Do not switch to `["total_cost_usd"]` to make it crash. Find the right event instead. On a slow reader, the docs say Claude Code waits for queued output to drain before it exits, capped at 30 seconds. — Lesson 3.12 and mistake 24.

**15. (added 2026-11, deepening)** An entry that fails validation is skipped, and "the run continues and exits cleanly". With stderr redirected or captured by CI, no warning is printed. The run is healthy, so the result says `success`. The only report is `mcp_server_errors` in the `system/init` event (entries with `name`, `type` such as `url_missing_type`, and `message`). The key is omitted when there are no errors, so read it with `.get`, and fail the job when it is a non-empty array. `--strict-mcp-config` makes only the servers passed with `--mcp-config` load, and keeps `.mcp.json`, `~/.claude.json` and plugin servers out. In `--bare` mode only servers given on the command line connect. — Lesson 3.13 and mistake 23.

**16. (added 2026-11, deepening)** Missing tool: the run exits with code 1 on the first tool call, with `Error: MCP tool mcp__permissions__approve (passed via --permission-prompt-tool) not found. Available MCP tools: none`. Debug with `claude mcp list` in the same directory, check the `mcp__<server>__<tool>` name, and raise `MCP_TIMEOUT` if the server needs over 30 seconds. Slow host: with a host and without `--permission-prompts none` or `permissions.denyInsteadOfPrompting`, "your run waits for that host to answer each permission request", so a slow host stalls the run. A wall-clock timeout around the process is what ends it. With `--permission-prompts none`: rules, `PermissionRequest` hooks and the mode still decide first, and only unresolved requests are denied. Claude is told nobody can approve. The flag also removes tools that need a person and cancels unanswered MCP elicitation requests, and it lasts one run. The documented return contract (errors page): the MCP tool returns one text block holding `{"behavior":"allow"}` or `{"behavior":"deny","message":...}`, with an optional `updatedInput` on allow. From v2.1.86 through v2.1.206 an allow needed `"updatedInput": {}`. The result must have no `structuredContent`, so a library that adds one turns the answer into a deny (for FastMCP from `mcp.server`, set `structured_output=False`). Still unverified: the argument names Claude Code passes to the tool (lesson 3.15 says "Not stated"; lab step 23c has you capture them on your version). — Lesson 3.15 and mistake 28.

**17. (added 2026-11, deepening)** The system prompt is built on a conversation's first request and recorded. Later `--resume` or `--continue` launches reuse it until compaction, even with different flags. Ways to get the new prompt: start a new session, or pass `--system-prompt-snapshot off` so it is rebuilt every request (in bare mode recording stays off unless you pass `--system-prompt-snapshot on`). An append flag keeps Claude Code's default prompt. `--system-prompt` replaces the whole prompt and drops "tool guidance and safety instructions", so you take responsibility for what the task still needs. It also removes the git status snapshot. The docs suggest a replace flag only for a non-coding agent in a pipeline no human watches. — Lesson 3.14 and mistakes 26 and 27.

**18. (added 2026-11, deepening)** The legs: private data the job can read (the API key, files, credentials), untrusted text (issue bodies written by strangers), and a way to send data out (network). Remove egress first, because the docs show network controls as enforced outside the model ("network controls can block that request entirely"). That means no direct network and a proxy that enforces a domain allowlist, injects credentials and logs traffic. What it cannot stop: data sent to a domain that is on the allowlist. Other holes: domain fronting where no TLS inspection happens, programs that ignore proxy variables, and a shared host kernel. Controls from the container sample (any two): `--cap-drop ALL`, `--security-opt no-new-privileges`, `--read-only`, size-limited `--tmpfs`, `--network none`, `--memory 2g`, `--cpus 2`, `--pids-limit 600`, `--user 1000:1000`, code mounted `:ro`. Do not mount `~/.ssh`, `~/.aws` or `~/.config`. The "three legs" framing is this lesson's advice, from an article the docs link and the brief did not open. — Lesson 3.16 and mistakes 29 and 30.

**19. (added 2026-11, deepening)** Per run: `total_cost_usd` on the result, a client-side estimate. Fleet in near real time: the `claude_code.cost.usage` metric. Billing truth: the Console Cost page and workspace spend limits, the Claude Code Analytics API (Admin API key), or the cloud bill on Bedrock, Vertex or Foundry. A short job sends nothing when the export interval is longer than the job (defaults are 60000 ms for metrics and 5000 ms for logs) or when the process is killed, because the CLI batches telemetry and flushes only on a clean exit within a short timeout. Set `OTEL_METRIC_EXPORT_INTERVAL` and `OTEL_LOGS_EXPORT_INTERVAL` to `1000`, let the job exit cleanly, and set `CLAUDE_CODE_OTEL_DIAG_STDERR=1` while setting up, because export failures are silent. Pool sizing rule (your own design): size from the organization's tokens and requests per minute, not from CPU, and lower the cap when `rate_limit` or `overloaded` retries appear. Documented: limits are organization-level and shared, and Claude Code retries up to 10 times. Your design: the pool size, the median-based cost alert and its multiple. The docs give no cap on parallel jobs and no alert recipe. — Lesson 3.17, 3.18 and mistakes 31 and 32.
