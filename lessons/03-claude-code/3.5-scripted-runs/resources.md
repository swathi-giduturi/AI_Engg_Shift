# Resource brief: 3.5 Scripted runs: running Claude Code with no person at the keyboard

Outcome: run Claude Code from a script, capture structured output and handle failure. Prerequisites: 3.4, 1.3. JD: R4. Brief built 2026-11-25.

Reading note: pages were read through the WebFetch tool, which returns a processed version. Pages marked "(cut off)" were longer than the tool read (first 100,000 characters only); nothing in a cut-off tail was read. The 3.4 lesson.md does not exist yet (no folder under lessons/03-claude-code), so names here follow the TOPICS.md row only. No note in "Notes for the content team" names topic 3.5 directly. The note about money and accounts applies (every model call costs money), and Lab 3 (module lab) uses "a scripted run that writes a structured report".

## 1. Key facts

1. Print mode runs Claude Code non-interactively: add `-p` (or `--print`) to a `claude` command. Example: `claude -p "Find and fix the bug in auth.py" --allowedTools "Read,Edit,Bash"`. https://code.claude.com/docs/en/headless
2. The docs call this "the Agent SDK via the CLI". The Agent SDK gives the same tools, agent loop and context management as Claude Code, as a CLI, a Python package and a TypeScript package. https://code.claude.com/docs/en/headless
3. Exit status: Claude Code "exits with code 0 on success and a non-zero code when the run fails". An invalid flag is reported on stderr before the run starts. A failure inside the run, such as missing authentication, is printed as the result on stdout. https://code.claude.com/docs/en/headless
4. `--output-format` has three values for print mode: `text` (default, plain text), `json` (structured JSON with result, session ID and metadata), `stream-json` (newline-delimited JSON for real-time streaming). https://code.claude.com/docs/en/headless
5. With `--output-format json`, the text answer is in the `result` field; the session ID is in `session_id`; the payload includes `total_cost_usd` and a per-model cost breakdown. https://code.claude.com/docs/en/headless
6. `--json-schema '<schema>'` with `--output-format json` returns output validated against a JSON Schema (print mode only). The validated data is in the `structured_output` field of the response. https://code.claude.com/docs/en/headless and https://code.claude.com/docs/en/cli-reference
7. If a run ends without valid structured output (for example Claude declined), the response has no `structured_output` field. The docs say to check the field is present before using it. https://code.claude.com/docs/en/headless
8. An invalid schema stops the run with `Error: --json-schema is not a valid JSON Schema` followed by the validator's diagnostic. The `format` keyword (for example `"format": "email"`) is accepted but treated as an annotation, not enforced. https://code.claude.com/docs/en/headless
9. Agent SDK docs: the SDK validates output against the schema and re-prompts on mismatch. If validation does not succeed within the retry limit, the result is an error. The SDK validates with JSON Schema draft-07, so schemas that declare a newer version are rejected. https://code.claude.com/docs/en/agent-sdk/structured-outputs
10. When a schema is set, Claude Code adds a tool named `StructuredOutput` that you never defined; the agent calls it to return its answer. Read the data from `structured_output` on the result message, not from the `tool_use` block. https://code.claude.com/docs/en/agent-sdk/structured-outputs
11. Result subtypes (Agent SDK `ResultMessage`; the `subtype` field is "the primary way to check termination state"): `success` (finished normally, `result` present), `error_max_turns` (hit the turn limit), `error_max_budget_usd` (hit the spend limit), `error_during_execution` (an error interrupted the loop, for example a cancelled request), `error_max_structured_output_retries` (no valid structured output within the retry limit). The `result` field exists only on `success`. https://code.claude.com/docs/en/agent-sdk/agent-loop
12. A `success` subtype does not by itself mean there is an answer. Treat the run as failed when `is_error` is `true` or `structured_output` is absent. `is_error` can be `true` on `success`, for example when the final model request ended in an API error or a refusal. https://code.claude.com/docs/en/agent-sdk/structured-outputs
13. Every result subtype carries `total_cost_usd`, `usage`, `num_turns` and `session_id`, so you can track cost and resume even after an error. After a session crash the final result is `error_during_execution` with cost fields possibly zeroed. https://code.claude.com/docs/en/agent-sdk/agent-loop
14. `stop_reason` on the result says why the model stopped on its final turn. Common values: `end_turn` (finished), `max_tokens` (output limit), `refusal` (declined). Check `stop_reason == "refusal"` to detect refusals. https://code.claude.com/docs/en/agent-sdk/agent-loop
15. `--max-turns N` limits agentic turns (print mode only; no limit by default). A turn is one pass of the loop; count each turn with tool calls plus one for the final text-only reply. Without that extra turn the run ends with `error_max_turns` and no final answer. https://code.claude.com/docs/en/cli-reference and https://code.claude.com/docs/en/agent-sdk/agent-loop
16. `--max-budget-usd N` stops the run once estimated spend reaches the amount (print mode only). Spend can pass the cap by up to the cost of the last response, plus running subagents, so leave headroom. https://code.claude.com/docs/en/cli-reference and https://code.claude.com/docs/en/agent-sdk/agent-loop
17. `total_cost_usd` is a client-side estimate computed from a price table bundled at build time, not billing data. The docs say not to bill end users or make financial decisions from it. https://code.claude.com/docs/en/agent-sdk/cost-tracking
18. With `--continue` / `--resume` the reported cost is the conversation's whole total (earlier runs included), but `--max-budget-usd` does not count totals restored from earlier runs. https://code.claude.com/docs/en/headless and https://code.claude.com/docs/en/cli-reference
19. Permissions with no one to answer: in Claude Code v2.1.302 or later, `claude -p` runs with no permission mode set start in Manual mode (`default` in SDK options). Calls needing approval are denied unless an allow rule, hook, `canUseTool` callback or `--permission-prompt-tool` approves them. https://code.claude.com/docs/en/permission-modes
20. Ways to get calls approved in `-p`: `--allowedTools "Bash(npm test)"` (allow rules), or `--permission-mode auto` (a classifier reviews calls). https://code.claude.com/docs/en/permission-modes
21. `--allowedTools` (alias `--allowed-tools`) lists tools that run without prompting. It does not restrict which tools exist; for that use `--tools`. `--disallowedTools` is a deny list: a bare name (for example `"Edit"`) removes the tool from Claude's context; a scoped rule such as `Bash(rm *)` leaves the tool and denies only matching calls. https://code.claude.com/docs/en/cli-reference
22. Rule syntax: `Bash(git diff *)` matches `git diff` with or without arguments. The space before `*` matters: `Bash(git diff*)` would also match `git diff-index`. https://code.claude.com/docs/en/headless
23. `--permission-mode` accepts `default`, `acceptEdits`, `plan`, `auto`, `dontAsk`, `bypassPermissions`, or `manual` (alias for `default`). https://code.claude.com/docs/en/cli-reference
24. `dontAsk` denies every call that would otherwise prompt; calls that need no approval and calls covered by allow rules still run. The docs recommend it for CI pipelines or restricted environments where you pre-define what Claude may do. `bypassPermissions` is for isolated environments (CI, containers) only. https://code.claude.com/docs/en/permission-modes and https://code.claude.com/docs/en/agent-sdk/agent-loop
25. `--permission-prompts none` (Claude Code v2.1.259 or later) denies anything that would prompt instead of waiting on a host; Claude is told nobody can approve and not to retry. In `stream-json` output, denials appear as `permission_denied` system messages and the final result lists them in `permission_denials`. Earlier versions reject the flag with an unknown-option error. https://code.claude.com/docs/en/headless
26. `--bare` skips auto-discovery of hooks, skills, custom commands, subagents, plugins, MCP servers, auto memory and CLAUDE.md, so scripted calls start faster and behave the same on any machine. The docs call it "the recommended mode for scripted and SDK calls" and say it will become the default for `-p` in a future release. Claude keeps Bash, file read and file edit tools. https://code.claude.com/docs/en/headless
27. Without `--bare`, `-p` runs the hooks in `.claude/settings.json` and connects servers in `.mcp.json` even in a folder you never trusted; there is no trust dialog and no per-server approval prompt. https://code.claude.com/docs/en/headless
28. `--bare` does not read OAuth credentials or the keychain. Authenticate with `ANTHROPIC_API_KEY` (key from the Claude Console) or an `apiKeyHelper` in the `--settings` JSON. `CLAUDE_CODE_OAUTH_TOKEN` is not read in bare mode. https://code.claude.com/docs/en/headless and https://code.claude.com/docs/en/authentication
29. For unattended auth outside bare mode: `claude setup-token` prints a one-year OAuth token (needs a Pro, Max, Ultra, Team or Enterprise plan); set it as `CLAUDE_CODE_OAUTH_TOKEN`. In `-p` mode an `ANTHROPIC_API_KEY` in the environment is always used when present. https://code.claude.com/docs/en/authentication
30. Stdin: print mode reads piped stdin (`cat build-error.txt | claude -p '...'`). Piped stdin is capped at 10MB; over the cap Claude Code exits with a clear error and non-zero status. https://code.claude.com/docs/en/headless
31. Signals: SIGTERM ends a `claude -p` run with exit code 143, leaving the in-progress turn unfinished with no result recorded. Send SIGINT first to end the turn cleanly. https://code.claude.com/docs/en/headless
32. `--output-format stream-json` needs `--verbose` (and `--include-partial-messages` for token deltas). Find each `result` message by `type`. `system/init` is normally the first event. `system/api_retry` is emitted before a retry, with fields `attempt`, `max_retries`, `retry_delay_ms`, `error_status`, `error` (categories include `authentication_failed`, `rate_limit`, `overloaded`, `billing_error`, `server_error`, `max_output_tokens`). https://code.claude.com/docs/en/headless
33. Session handling: `--continue` continues the most recent conversation; `--resume <id>` continues a specific one. Capture the ID with `jq -r '.session_id'`. `--no-session-persistence` (print mode only) stops sessions being saved to disk and makes them unresumable. https://code.claude.com/docs/en/headless and https://code.claude.com/docs/en/cli-reference
34. `--fallback-model sonnet,haiku` enables automatic fallback to the listed model(s), in order, when the primary model is overloaded or unavailable. https://code.claude.com/docs/en/cli-reference
35. `--append-system-prompt "..."` adds instructions and keeps Claude Code's default prompt; `--system-prompt` replaces the whole prompt. https://code.claude.com/docs/en/headless and https://code.claude.com/docs/en/cli-reference
36. A `claude -p` run can stay open after Claude's turn to wait for background work; the default cap on idle waiting is 10 minutes (`CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS`, `0` = no cap). In bare mode background tasks are off. https://code.claude.com/docs/en/headless
37. SDK single-shot `query()` yields the error result and then raises an error such as `Reached maximum number of turns`; the underlying Claude Code process also exits with a nonzero code. Wrap the loop in try/except. https://code.claude.com/docs/en/agent-sdk/agent-loop

(37 facts listed; lesson writers should treat facts 1-12, 15-16, 19-22, 25-26, 29, 31 and 33 as the core and the rest as supporting.)

### 1b. Scheduled and unattended runs, and verifying unattended work (added 2026-11)

Reading note for this addition (2026-11-26): the cloud scheduled-tasks page was read through WebFetch and its saved output (about 49,000 characters) was read from the start to about line 289 and from line 340 to the end; the GitHub-trigger section (lines 290-339, event list and filters) was not read. The best-practices page (about 51,000 characters) was read in full except the last "What you can stop doing" rows. The permission-modes page was read only through a targeted query on auto mode (it is 121,905 characters; the last 21,905 were not read).

38. Three ways to schedule Claude Code work (the docs' comparison table). Cloud: runs on Anthropic-managed cloud, machine need not be on, no open session needed, no access to local files (fresh clone), minimum interval 1 hour. Desktop: runs on your machine, machine must be on, no open session needed, access to local files, minimum interval "1 minute when Claude sets it, 1 hour in the forms" (the Desktop value is quoted in full; per the Desktop scheduled-tasks page comparison table, https://code.claude.com/docs/en/desktop-scheduled-tasks). `/loop`: runs on your machine, needs an open session, 1 minute minimum. The docs' advice: cloud for work that must run without your machine, Desktop for local files and tools, `/loop` for quick polling in a session. https://code.claude.com/docs/en/scheduled-tasks.md
39. `/loop` is session-scoped. Forms: `/loop 5m check the deploy` (fixed interval), `/loop check the deploy` (Claude picks a delay between one minute and one hour each iteration), bare `/loop` (built-in maintenance prompt, or `.claude/loop.md` / `~/.claude/loop.md` if present; content past 25,000 bytes is truncated). Units: `s`, `m`, `h`, `d`. https://code.claude.com/docs/en/scheduled-tasks.md
40. Underlying tools for session-scoped tasks: `CronCreate` (5-field cron expression, prompt, recurring or once), `CronList`, `CronDelete` (cancel by 8-character ID). A session holds up to 50 tasks. Times use your local timezone. Cron supports `*`, single values, `*/15` steps, ranges, lists; not `L`, `W`, `?` or names such as `MON`. https://code.claude.com/docs/en/scheduled-tasks.md
41. `/loop` limits: tasks fire only while Claude Code is running and idle; no catch-up for missed fires (a missed task fires once when Claude becomes idle); recurring tasks expire 30 days after creation (7 days before v2.1.330), firing one last time; a run can start late by jitter (up to half the gap to the next run, at most 30 minutes, except `*/5 * * * *`). `CLAUDE_CODE_DISABLE_CRON=1` disables the scheduler. https://code.claude.com/docs/en/scheduled-tasks.md
42. The scheduled-tasks page itself points to cloud tasks, Desktop tasks or GitHub Actions for "cron-driven automation that needs to run unattended". https://code.claude.com/docs/en/scheduled-tasks.md
43. Cloud scheduled tasks (formerly "routines") are a saved configuration of a prompt, one or more repositories and connectors, run on Anthropic-managed cloud infrastructure. They are marked a research preview: "Behavior, limits, and the API surface may change." Available on Pro, Max, Ultra, Team and Enterprise plans. Create at claude.ai/code/routines, in the Desktop app, or with `/schedule` in the CLI (alias `/routines`). https://code.claude.com/docs/en/routines.md
44. A cloud task can have three trigger types: Schedule (recurring or one-off), API (HTTP POST to the task's own endpoint with a bearer token), GitHub (repository events). A task created with `/schedule` has a schedule trigger; the API trigger and its token are managed on the web only. https://code.claude.com/docs/en/routines.md
45. Cloud schedule rules: minimum interval one hour (expressions that run more often than once per hour are rejected); a run scheduled exactly on the hour "can start several minutes late", so pick a few minutes past (for example 9:07); a raw five-field cron expression is read in UTC unless it starts with a `CRON_TZ=` prefix; presets use your local time zone. https://code.claude.com/docs/en/routines.md
46. CLI management of cloud tasks: `/schedule list`, `/schedule update`, `/schedule run`; example creation prompts `/schedule daily PR review at 9am` and `/schedule tomorrow at 9am, summarize yesterday's merged PRs`. You can ask `/schedule why did my nightly review do nothing this morning?` to have Claude read a run's log (requires v2.1.227 or later). https://code.claude.com/docs/en/routines.md
47. Each cloud run is a new full session; the prompt must be "self-contained and explicit about what to do and what success looks like". The saved prompt is not live user input and "can't act as approval or consent for actions during the run". Runs start in auto mode unless it is unavailable; a classifier allows or blocks actions. A cloud run still stops and waits in some cases: for actions that prompt even in auto mode (for example an ask rule match), and on repeated blocks ("one block doesn't end the run. Once blocks reach auto mode's repeated-block thresholds, a permission prompt appears in the run's session and waits until someone answers it"). If auto mode is unavailable (organization turned it off, or the task's model does not support it), "the run keeps the permission mode it launched in"; to answer a waiting prompt, open the run from the task's detail page. So a cloud run can stall on a prompt, unlike `-p` (fact 64). https://code.claude.com/docs/en/routines.md
48. What a cloud run can reach is set by the selected repositories, the cloud environment's network access and variables, and the connectors included. All connected connectors are included by default; remove those not needed. The Default environment has Limited network access with Allow package managers checked; a blocked host fails with an error such as `403` or `ENOTFOUND`. https://code.claude.com/docs/en/routines.md
49. Cloud task output and branches: each repository is cloned each run from its default branch; Claude pushes to a `claude/`-prefixed branch unless the prompt says otherwise. Use GitHub branch protection or rulesets to control pushes. Work done through GitHub or connectors appears as you (your GitHub user, your linked accounts). Tasks belong to your account, are not shared with teammates, and count against your usage. https://code.claude.com/docs/en/routines.md
50. Checking a cloud run afterwards: the task's History list; click a run to open it as a full session. Row outcomes: Succeeded, Failed (row ends with "Error"), Cancelled. The docs say these "say how the session ended, not whether Claude completed the work your prompt describes, so open the run and read its transcript". Blocked network requests and work Claude could not complete show in the transcript, not on the row. https://code.claude.com/docs/en/routines.md
51. Cloud limits (per hour, no overage): scheduled runs including one-off, 100 per account; Run now plus API fires plus re-running a one-off task, 30 per task; Run now and one-off re-run, 100 per account; API fires, 100 per account. Runs also draw down subscription usage. Without usage credits, extra runs are rejected until the usage window resets. Over an hourly limit (re-read 2026-12-01, "Usage and limits" table): a scheduled run "waits until the limit resets"; Run now, API fires and re-running a one-off task "fail until the limit resets". https://code.claude.com/docs/en/routines.md
52. If the GitHub connection is missing or expired when a cloud run is due, the task skips runs for up to 72 hours, then turns off until you reconnect. https://code.claude.com/docs/en/routines.md
53. Cloud API trigger: POST to `https://api.anthropic.com/v1/claude_code/routines/<trigger id>/fire` with headers `Authorization: Bearer <token>`, `anthropic-beta: experimental-cc-routine-2026-04-01`, `anthropic-version: 2023-06-01`, and optional body `{"text": "..."}`. Response has `type`, `claude_code_session_id`, `claude_code_session_url`. A wrong token gives `401`. The `text` arrives wrapped in a `<routine-fire-payload>` block labelled untrusted data. https://code.claude.com/docs/en/routines.md
54. Desktop scheduled tasks start a new session on a schedule. Local tasks run only while the Desktop app is open and the computer is awake; a run skipped by sleep is not made up exactly: on wake Desktop starts one catch-up run for the most recently missed time within the last seven days. The docs advise guardrails in the prompt itself for timing ("If it's after 5pm, skip the review..."). https://code.claude.com/docs/en/desktop-scheduled-tasks
55. Desktop task details: History shows every past run including skipped ones (with the reason: computer asleep, previous run still in progress, or other tasks running); the prompt lives at `~/.claude/scheduled-tasks/<task-name>/SKILL.md`; each task has its own permission mode; a run stalled on a permission prompt must be answered in the run's session; the docs suggest clicking Run now after creating a task and approving prompts so later runs skip them. https://code.claude.com/docs/en/desktop-scheduled-tasks
56. GitHub Actions schedule: with a `prompt` input the action runs in automation mode on any event including a cron `schedule`. For a plain-text prompt Claude has no shell or GitHub API access until you grant tools with `--allowedTools` in `claude_args` or a `permissions.allow` rule in the `settings` input. By default results appear in the workflow run log. GitHub runs scheduled workflows only from the default branch and, in public repositories, disables the schedule after 60 days without repository activity. https://code.claude.com/docs/en/github-actions
57. GitHub Actions bot check: events no user authors, such as `schedule`, skip the write-access check, but the bot-actor check still applies. GitHub attributes a scheduled run to a repository user, usually the one who last changed the `cron` line; if that user is a bot, list it in `allowed_bots`. https://code.claude.com/docs/en/github-actions
58. GitHub Actions cost controls named by the docs: `--max-turns` in `claude_args`, workflow-level timeouts, and GitHub concurrency controls. Never commit keys; use `${{ secrets.ANTHROPIC_API_KEY }}` (or `claude_code_oauth_token` with `CLAUDE_CODE_OAUTH_TOKEN`). The action is `anthropics/claude-code-action@v1`. https://code.claude.com/docs/en/github-actions
59. Best-practices page, "Let Claude run without you": before a run goes unattended, ask five questions. (1) Does it know what done looks like? (2) Can it check its own work? (3) What is it allowed to touch? (4) What stops it (`--max-turns`, `--max-budget-usd`, a spend limit)? (5) Where does the result go, and who signs off (a PR, comment or summary, then a person approving the merge or deploy)? https://code.claude.com/docs/en/best-practices
60. Same page: "Claude stops when the work looks done." Give it a check that returns pass or fail (a test file, a build's exit code, a linter, a script diffing output against a fixture, a browser screenshot). Options from loosest to strictest: say so in the prompt; `/goal <condition>` (a separate model checks the conversation after each turn); a `Stop` hook; review by something that did not write the code (`/code-review`, a fresh subagent). https://code.claude.com/docs/en/best-practices
61. A `Stop` hook runs your script whenever Claude tries to end its turn and sends Claude back to work if the script exits with code 2; stderr goes back to Claude as the reason. If it blocks eight stops in a row with no tool call between them, Claude Code overrides the next block and ends the turn; raise the cap with `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`. Note: `--bare` skips hooks, and hooks passed with `--settings` do not run under `--bare`, so do not use `--bare` for a run that needs the hook. https://code.claude.com/docs/en/best-practices
62. Evidence rule from the same page: ask Claude for evidence, "the command it ran and its output, or the screenshot. 'All tests pass' on its own tells you very little... For a session you weren't watching, it's also the only evidence you have." `/verify` (build and run the app and look at the result) catches problems tests and typechecks miss. Fact: skills with `disable-model-invocation: true`, including the bundled `/verify`, do not run as a `/loop` prompt (they reach Claude as plain text). https://code.claude.com/docs/en/best-practices and https://code.claude.com/docs/en/scheduled-tasks.md
63. Deterministic vs model-judged: hooks, deny rules, tests, `Stop` hook, CI, `--max-turns` / `--max-budget-usd`, branch protection are enforced by the harness or by people; prompts, `CLAUDE.md`, auto mode's classifier and Claude's own summary are model decisions. `deny` rules hold in every permission mode, including auto and `bypassPermissions`. https://code.claude.com/docs/en/best-practices
64. Auto mode in `-p`: pass `--permission-mode auto`. A classifier block denies that one action and Claude carries on; with no `--permission-prompt-tool` there is no prompt to fall back to, so when repeated blocks reach the threshold (3 in a row or 20 total, not configurable) the action does not run and Claude keeps working; the run is not stopped. Auto mode "reduces permission prompts but does not guarantee safety". Requires a supported model (for example Sonnet 4.6 or later, Opus 4.6 or later on the Anthropic API). https://code.claude.com/docs/en/permission-modes and https://code.claude.com/docs/en/best-practices
65. Best-practices script pattern: `claude --bare -p ... --allowedTools ... --permission-mode dontAsk --max-turns 20` in a shell loop; the model replies `OK` or `FAIL`; "a run that hits the turn limit exits with an error instead". The page says try it on three files first, then run the rest. https://code.claude.com/docs/en/best-practices
66. Warnings from the best-practices page: before leaving a cloud scheduled task running, protect `main` with a GitHub branch rule the task cannot bypass, and "watch the first few runs of anything new before trusting it unattended". `/schedule` needs a claude.ai login rather than an API key. https://code.claude.com/docs/en/best-practices

### 1c. Deepening: streaming input and output, MCP and agent flags, system prompt files, sessions (added 2026-11-27, deepening)

Reading note: pages opened on 2026-11-27: cli-reference (full flag table, 51.7 KB, read in full), headless (read in full), errors.md (only characters 0 to 100,000 and 200,000 to 400,000 of 650,785 were read), monitoring-usage (first 100,000 of 183,752 characters), security, agent-sdk/secure-deployment, agent-sdk/hosting, agent-sdk/observability, agent-sdk/user-input, agent-sdk/streaming-vs-single-mode, authentication, costs, routines.md (GitHub-trigger section, now read), agent-sdk/typescript (characters 60,000 to 160,000 only, for `SDKResultMessage`).

67. `--input-format` sets the input format for print mode; options are `text` and `stream-json`. The reference example is `claude -p --input-format stream-json --output-format stream-json --verbose`. https://code.claude.com/docs/en/cli-reference
68. The CLI pages do not document the line shape Claude Code expects on stdin for `--input-format stream-json`. A docs-gap issue in the maintainer repo says the same, and says stdin is expected to be UTF-8 newline-delimited JSON (citing changelog v2.1.94, a fix for corrupted CJK text). The issue was closed "not planned" by a bot on Jul 25, 2026, with no maintainer comment and no example line. https://github.com/anthropics/claude-code/issues/44911
69. The Agent SDK streaming-input page does show the user-message object an SDK app yields: `{ type: "user", message: { role: "user", content: "..." }, parent_tool_use_id: null }` (TypeScript `SDKUserMessage`); in Python the dict is `{"type": "user", "message": {"role": "user", "content": ...}}`. `content` is a string or a list of blocks such as `{ type: "text", text }` and `{ type: "image", source: { type: "base64", media_type, data } }`. That page does not say the CLI's stdin takes the same shape; treat that as an inference (see section 7c). https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode
70. `--replay-user-messages` re-emits user messages from stdin back on stdout for acknowledgment; it requires both `--input-format stream-json` and `--output-format stream-json`. https://code.claude.com/docs/en/cli-reference
71. `--max-turns` with `--input-format stream-json`: a message still queued when the limit ends a turn "stays queued and starts a new turn with its own limit". In a run whose prompt came as text (not `stream-json` input), a pending self-paced `/loop` wakeup keeps the run waiting even past the 10-minute background cap. https://code.claude.com/docs/en/cli-reference and https://code.claude.com/docs/en/headless
72. `--include-partial-messages`: "Include partial streaming events in output. Requires `--print` and `--output-format stream-json`." Partial tokens arrive as events with `type == "stream_event"` and `event.delta.type == "text_delta"`; the docs' jq filter is `jq -rj 'select(.type == "stream_event" and .event.delta.type? == "text_delta") | .event.delta.text'`. https://code.claude.com/docs/en/headless
73. `--verbose` is described as "Enable verbose logging, shows full turn-by-turn output". The docs pair `--output-format stream-json` with `--verbose` in every example, and `--prompt-suggestions` states "Requires `--print`, `--output-format stream-json`, and `--verbose`". No page opened says in one sentence what `--verbose` changes for `json` output; see section 8c. https://code.claude.com/docs/en/cli-reference
74. Reading a stream: find each `result` message by `type`, because a message such as a task notification can follow a result and start another turn. If your consumer reads slowly, Claude Code waits for queued output to drain before exiting, "capped at 30 seconds". https://code.claude.com/docs/en/headless
75. `--include-hook-events` adds hook lifecycle events to the stream (requires `--output-format stream-json`); `SessionStart` and `Setup` hook events are always included. `--forward-subagent-text` (needs `--print` and `stream-json`, v2.1.211+) also emits subagent text and thinking blocks; every subagent message carries `parent_tool_use_id` (main conversation messages carry `null`; a forked skill started by prompt `/<skill-name>` carries a value starting `forked-command-`). https://code.claude.com/docs/en/cli-reference and https://code.claude.com/docs/en/headless
76. Stream result type: the Agent SDK TypeScript reference defines `SDKResultMessage`. Success variant fields include `type: "result"`, `subtype: "success"`, `session_id`, `duration_ms`, `duration_api_ms`, `is_error`, `num_turns`, `result`, `stop_reason`, `total_cost_usd`, `usage`, `modelUsage`, `permission_denials`, optional `structured_output`, optional `api_error_status`, optional `terminal_reason`. The error variant has `subtype` one of `error_max_turns`, `error_during_execution`, `error_max_budget_usd`, `error_max_structured_output_retries`, and an `errors: string[]` field; it has no `result` and no `structured_output`. The headless page links this type for the stream-json `result` message. https://code.claude.com/docs/en/agent-sdk/typescript (characters 60,000 to 160,000) and https://code.claude.com/docs/en/headless
77. `system/init` fields a CI script can gate on: `plugins` (loaded, each with `name`, `path`), `plugin_errors` (each `plugin`, `type`, `message`; key omitted when none), `mcp_servers` (each `name`, `status`), `mcp_server_errors` (entries skipped by validation, each `name`, `type`, `message`; `type` examples `unknown_type`, `url_missing_type`, `invalid_config`, `reserved_name`; key omitted when none, "so a CI gate can fail on a non-empty array"). `system/init` also may carry a `capabilities` array to feature-detect instead of comparing version strings. https://code.claude.com/docs/en/headless
78. `--mcp-config <file-or-json>` loads MCP servers from JSON files or strings, space-separated. With `-p`, Claude Code waits for pending servers before the first turn, up to `MCP_TIMEOUT` (30 seconds by default; needs v2.1.221+). A remote server with a cached tool list skips the wait and shows `pending` in `system/init`. Entries that fail validation (for example a `url` entry with no `type`) are skipped, "The run continues and exits cleanly"; with stderr redirected or captured by CI, no warning is printed, so only `mcp_server_errors` reports it. Scope note (re-read 2026-12-02): the headless page describes `mcp_server_errors` as "`--mcp-config` entries skipped by config validation" and adds "Affected servers are absent from `mcp_servers`"; so a gate on `mcp_server_errors` only sees entries passed with `--mcp-config`, and a second check that the expected server name appears in `mcp_servers` is the documented complement. With `--bare` and no `--mcp-config`, no MCP server connects at all. https://code.claude.com/docs/en/cli-reference and https://code.claude.com/docs/en/headless
79. `--strict-mcp-config` skips MCP servers configured in places such as `.mcp.json`, `~/.claude.json` or a plugin, and loads only those passed with `--mcp-config`. Example: `claude --strict-mcp-config --mcp-config ./mcp.json`. In `--bare` mode only servers supplied on the command line connect. https://code.claude.com/docs/en/cli-reference and https://code.claude.com/docs/en/headless
80. `--agents` defines custom subagents as JSON. Example from the reference: `claude --agents '{"reviewer":{"description":"Reviews code","prompt":"You are a code reviewer"}}'`. With `--print` the value can be a path to a JSON file (v2.1.281+). Claude Code validates it at startup and exits on an invalid value (validation v2.1.242+). Error strings listed in the errors page index: `Error: Invalid --agents configuration:`, `Error: --agents takes a JSON object, or a file path only with --print (-p)`, `Error: --agents file not found`. The full field list and the validation-skip options were read on 2026-12-01: see facts 120 and 121. https://code.claude.com/docs/en/cli-reference and https://code.claude.com/docs/en/errors.md
81. System prompt flags (all five work in interactive and non-interactive modes): `--system-prompt` replaces the whole default prompt; `--system-prompt-file` replaces it with file contents; `--append-system-prompt` appends text to the default prompt; `--append-system-prompt-file` appends file contents; `--system-prompt-snapshot` (`off` or `on`) controls whether a conversation keeps its first-request prompt. To replace and still append, pass a replace flag together with an append flag. From v2.1.283 a flag and its own file form can be combined (for example `--append-system-prompt` with `--append-system-prompt-file`). File contents come first, then a blank line, then the inline text. Example: `claude -p --append-system-prompt-file ./style.md --append-system-prompt "Always reply in French" "Summarize README.md"`. https://code.claude.com/docs/en/cli-reference
82. Replacement drops "tool guidance and safety instructions", so you "take responsibility for whatever your task still needs"; the docs recommend an append flag when Claude should stay a coding assistant, and a replace flag for a non-coding agent in a pipeline no human watches. `--system-prompt` and `--system-prompt-file` also remove the git status snapshot (headless page). A line containing only `__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__` in replacement text splits static (cached) from per-run text (v2.1.275+). `--exclude-dynamic-system-prompt-sections` moves per-user context (such as the auto memory location) into the first user message for better prompt-cache reuse in scripted multi-user workloads; it is ignored when `--system-prompt` or `--system-prompt-file` is set. https://code.claude.com/docs/en/cli-reference and https://code.claude.com/docs/en/headless
83. The system prompt is built once on a conversation's first request and recorded; later `--resume` / `--continue` launches reuse it until compaction, even if you pass different flags. `--system-prompt-snapshot off` rebuilds it every request. In bare mode, recording stays off unless `--system-prompt-snapshot on` (outside cloud sessions). Version notes (re-read 2026-12-02, "System prompt flags in resumed conversations"): "Before v2.1.265, passing any of the system prompt flags also turned recording off unless you passed `--system-prompt-snapshot on`" (so on older versions a changed flag on `--resume` takes effect, and the "recorded once" behaviour does not hold); "Before v2.1.268, sessions that don't fetch feature flags, including sessions on Amazon Bedrock, Google Cloud's Agent Platform, and Microsoft Foundry, rebuilt the prompt on every request and `--system-prompt-snapshot` had no effect." Check `claude --version` before relying on the recorded-once behaviour. https://code.claude.com/docs/en/cli-reference
84. `--session-id <uuid>`: "Use a specific session ID for the conversation (must be a valid UUID)"; example `claude --session-id "550e8400-e29b-41d4-a716-446655440000"`. `--fork-session` creates a new session ID when resuming (with `--resume` or `--continue`). `--resume` also accepts the absolute path of a session `.jsonl` transcript. `--continue` skips sessions created with `claude -p` or the SDK, but `claude -p --continue` includes them. https://code.claude.com/docs/en/cli-reference and https://code.claude.com/docs/en/headless
85. Exit and stderr behaviours seen: `--permission-prompt-tool` pointing at a missing tool makes the run exit with exit code 1 on the first tool call, message `Error: MCP tool mcp__permissions__approve (passed via --permission-prompt-tool) not found. Available MCP tools: none`. `claude auth status` exits 0 if logged in, 1 if not. A `claude -p` run can exit 0 while a subagent's long command is still running in the background after its timeout; raise `BASH_DEFAULT_TIMEOUT_MS` (example 300000). https://code.claude.com/docs/en/errors.md (characters 300,000 to 400,000), https://code.claude.com/docs/en/cli-reference and https://code.claude.com/docs/en/headless

### 1d. Deepening: `--permission-prompt-tool` (added 2026-11-27, deepening)

86. `--permission-prompt-tool` "Specify an MCP tool to handle permission prompts in non-interactive mode." Pass the full name `mcp__<server>__<tool>` of a tool on an MCP server that the run loads (for example via `--mcp-config`). Claude Code waits for that server to connect before the first turn, up to `MCP_TIMEOUT` (30 seconds default). Example: `claude -p --mcp-config ./mcp.json --permission-prompt-tool mcp__permissions__approve "query"`. The tool cannot approve an MCP tool marked as requiring user interaction: an `allow` result for one is converted to a deny (v2.1.199+). https://code.claude.com/docs/en/cli-reference
87. Troubleshooting for it: run `claude mcp list` in the same directory to confirm the server is connected; confirm the name matches `mcp__<server>__<tool>`; raise `MCP_TIMEOUT` if the server needs more than 30 seconds (before v2.1.206 startup did not wait for the server at all). https://code.claude.com/docs/en/errors.md (characters 300,000 to 400,000)
88. What the tool must return: see fact 119 (verified 2026-12-01 from the errors page; this supersedes the earlier "not reached" note). For comparison, the Agent SDK `canUseTool` callback, which answers the same kind of request, returns either allow with the (possibly modified) input (`{ behavior: "allow", updatedInput }` in TypeScript, `PermissionResultAllow(updated_input=...)` in Python) or deny with a reason (`{ behavior: "deny", message }`, `PermissionResultDeny(message=...)`). Claude sees the deny message. Before v2.1.207 an allow result with no `updatedInput` was rejected and the call denied with a validation error. The `canUseTool` pages do not themselves say the MCP tool uses the same field names; the errors page (fact 119) does give the MCP tool's JSON. https://code.claude.com/docs/en/agent-sdk/user-input
89. Permission-host rules: the `canUseTool` callback "can stay pending indefinitely"; the docs suggest a `PreToolUse` hook returning the `defer` decision if a person may take longer than your process can stay running. An earlier step (deny rules, permission mode, allow rules) can allow or deny a call before `canUseTool` runs; in `dontAsk` mode it is not called. https://code.claude.com/docs/en/agent-sdk/user-input
119. Permission prompt tool contract (read 2026-12-01, errors.md characters 400,000 to 500,000). Error string when the tool's answer is unreadable, so the waiting tool call does not run even if the answer allowed it: `Permission prompt tool returned an invalid result. Expected a single text block param with type="text" and a string text value.` Return rules: return one text block whose text is `{"behavior": "allow"}` or `{"behavior": "deny", "message": "<reason>"}`; to change the input add `updatedInput` to the `allow` object; "From v2.1.86 through v2.1.206, an `allow` needed `"updatedInput": {}` to keep the input." Return no `structuredContent` (an MCP SDK may add it on its own); register the tool with `structured_output=False` for `FastMCP` or `MCPServer` from `mcp.server`, with `output_schema=None` and return a string for `FastMCP` from `fastmcp`, or without `outputSchema` in the MCP TypeScript SDK. If the error appears only with inputs of about 40 KB or more, do not copy the input into `updatedInput` or a deny's `message`; to change an input that large, raise the prompt tool's output limit (page links https://code.claude.com/docs/en/mcp.md#raise-the-limit-for-a-specific-tool, not opened). https://code.claude.com/docs/en/errors.md#permission-prompt-tool-returned-an-invalid-result
120. `--agents` JSON structure (sub-agents page, "Choose the subagent scope", read 2026-12-01, characters 0 to 100,000 of 114,123): each top-level key is the agent's name, its value the definition; names cannot start with `-`. `prompt` is the system prompt (the markdown body of a file-based subagent); it may be empty, and an empty prompt needs v2.1.281+. Other supported fields: `description`, `tools`, `disallowedTools`, `model`, `permissionMode`, `mcpServers`, `hooks`, `maxTurns`, `autoCompactWindow`, `skills`, `initialPrompt`, `memory`, `effort`, `background`, `omitClaudeMd`, `isolation`. `name` is not a JSON field; `color` is ignored rather than rejected, along with `experimental`. The page marks no field required for `--agents` JSON (the fetch tool's summary; one-line meanings of each field were not read). Example: `claude --agents '{"code-reviewer": {"description": "Expert code reviewer. Use proactively after code changes.", "prompt": "You are a senior code reviewer. Focus on code quality, security, and best practices.", "tools": ["Read", "Grep", "Glob", "Bash"], "model": "sonnet"}}'`. File form: `claude -p --agents ./agents.json "Review my changes"` (v2.1.281+, `-p` only). https://code.claude.com/docs/en/sub-agents.md#choose-the-subagent-scope
121. `Invalid --agents configuration` (errors.md, characters 300,000 to 400,000, read 2026-12-01). Output: `Error: Invalid --agents configuration:` then `<what failed>`; `claude` exits with code 1. Checks run in order and stop at the first failure: (1) invalid JSON (value starts with `{` but does not parse, or the file does not parse; one `invalid JSON:` line with the parser's message); (2) schema mismatch (one line per problem); (3) invalid name (`<name>: agent names must not start with '-'`). More than 20 problem lines print the first 20 then `…and N more`. Skipped or relaxed: with `--safe-mode` or `CLAUDE_CODE_SAFE_MODE`, `--agents` is ignored entirely so not validated; with `--resume` or `--continue`, inline JSON is not checked and the session starts, but a value read from a file is checked every launch. File-form errors: `Error: --agents takes a JSON object, or a file path only with --print (-p)` (path given in an interactive session) and `Error: --agents file not found: <path>` (also possible when the shell mangled inline JSON). Before v2.1.242 the session started even with an invalid value. https://code.claude.com/docs/en/errors.md#invalid-agents-configuration
122. `--bare` wording and version note (verified on the headless page 2026-12-01). The page calls `--bare` "the recommended mode for scripted and SDK calls that don't need hooks". Before v2.1.286 the bare-mode limits on MCP, system reminders and background tasks held only partly. This qualifier ("that don't need hooks") matches fact 61: `--bare` skips hooks. The page says `--bare` "will become the default for `-p` in a future release". https://code.claude.com/docs/en/headless
123. `dontAsk` exceptions (headless page, "Auto-approve tools", verified 2026-12-01): in `dontAsk` mode Claude Code denies every call that would otherwise prompt, "though a mod you installed can still approve some of those calls". Calls that need no approval in Manual mode (such as file reads in working directories and the read-only command set) and calls covered by `--allowedTools` entries or `permissions.allow` rules still run. `AskUserQuestion`, connector tools your organization set to `ask`, MCP tools marked `requiresUserInteraction`, and reads from network paths "are denied even when an allow rule matches". https://code.claude.com/docs/en/headless
90. In a `-p` run with a permission host (`canUseTool` or `--permission-prompt-tool`), without `--permission-prompts none` or the `permissions.denyInsteadOfPrompting` setting "your run waits for that host to answer each permission request". With `--permission-prompts none`, permission rules, `PermissionRequest` hooks and the permission mode still decide first; only unresolved requests are denied. `--permission-prompts none` also removes tools that need a person (such as `AskUserQuestion`) and cancels unanswered MCP elicitation requests. The flag lasts one run; set `permissions.denyInsteadOfPrompting` to `true` in user or managed settings for later runs. https://code.claude.com/docs/en/headless

### 1e. Deepening: prompt injection, least privilege and egress in unattended runs (added 2026-11-27, deepening)

91. Threat model: "Agents can take unintended actions due to prompt injection (instructions embedded in content they process) or model error." Defence in depth is still advised: "if an agent processes a malicious file that instructs it to send customer data to an external server, network controls can block that request entirely." https://code.claude.com/docs/en/agent-sdk/secure-deployment
92. Security page best practices for untrusted content: review suggested commands before approval; "Avoid piping untrusted content directly to Claude"; verify changes to critical files; use virtual machines to run scripts and make tool calls, especially with external web services. The page adds "no system is completely immune to all attacks". For more isolation, run the whole Claude Code process inside the sandbox runtime or a dev container. https://code.claude.com/docs/en/security
93. A `-p` session shows no workspace trust dialog and no per-server approval prompt, and a repository's hooks and `.mcp.json` run (see fact 27); `--bare` and `--strict-mcp-config` are the documented ways to keep repository-supplied content out of a scripted run. https://code.claude.com/docs/en/security and https://code.claude.com/docs/en/headless
94. Least-privilege table from the secure-deployment page: Filesystem, "Mount only needed directories, prefer read-only"; Network, "Restrict to specific endpoints via proxy"; Credentials, "Inject via proxy rather than exposing directly"; System capabilities, "Drop Linux capabilities in containers". https://code.claude.com/docs/en/agent-sdk/secure-deployment
95. Hardened container sample uses `--cap-drop ALL`, `--security-opt no-new-privileges`, `--read-only`, `--tmpfs /tmp:rw,noexec,nosuid,size=100m`, `--network none`, `--memory 2g`, `--cpus 2`, `--pids-limit 600`, `--user 1000:1000`, code mounted `:ro`, and a proxy Unix socket mounted in. It warns against mounting `~/.ssh`, `~/.aws`, `~/.config`; read-only code mounts can still expose `.env`, `~/.git-credentials`, `~/.aws/credentials`, `.npmrc`, `*.pem` and similar files. https://code.claude.com/docs/en/agent-sdk/secure-deployment
96. Egress control: run a proxy outside the agent boundary that enforces a domain allowlist, injects credentials and logs traffic. Two routes: `ANTHROPIC_BASE_URL` (sampling requests only, plaintext to your proxy) and `HTTP_PROXY` / `HTTPS_PROXY` (all HTTP traffic; HTTPS is an opaque CONNECT tunnel without TLS interception). Caveats from the page: inside the allowlist the agent can send data to any allowed domain; sandbox-runtime does no TLS inspection, so domain fronting may reach hosts outside the allowlist; some programs ignore proxy variables (Node.js `fetch()` unless `NODE_USE_ENV_PROXY=1` on Node 24+). https://code.claude.com/docs/en/agent-sdk/secure-deployment
97. Sandbox runtime (`anthropics/sandbox-runtime`) enforces filesystem and network limits at OS level: `bubblewrap` on Linux, `sandbox-exec` on macOS, with a built-in proxy for allowed domains. The page says it "raises the bar significantly with minimal setup" for many single-developer and CI/CD cases, with the caveat of a shared host kernel. https://code.claude.com/docs/en/agent-sdk/secure-deployment
98. Token scope: `claude setup-token` prints a one-year OAuth token for CI and scripts; it "can only make model requests, so it can't establish Remote Control sessions or fetch claude.ai connectors. MCP servers you configure locally still work." It authenticates with your subscription. Bare mode does not read it. https://code.claude.com/docs/en/authentication
99. Credential expiry in unattended runs: `claude auth status --text` shows a `Sign-in ends:` line (v2.1.318+); when the later date is under 10 days away, a `claude -p` run with text output prints `Warning: this sign-in` on stderr. `claude auth status` JSON has `authMethod` (`none`, `claude.ai`, `oauth_token`, `api_key`, `api_key_helper`, `third_party`). Docs say "Renewing early matters most for sessions that run unattended." https://code.claude.com/docs/en/authentication and https://code.claude.com/docs/en/cli-reference
100. Where credentials live: macOS Keychain; when the Keychain rejects a write (for example locked in an SSH session) Claude Code writes `~/.claude/.credentials.json` with mode `0600`, as on Linux. `CLAUDE_CONFIG_DIR` moves that file and keys the Keychain entry to that directory. Auth precedence: cloud provider variables, `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_API_KEY`, `apiKeyHelper`, `CLAUDE_CODE_OAUTH_TOKEN`, profiles, then `/login` subscription OAuth. https://code.claude.com/docs/en/authentication
101. `--restricted` (v2.1.248+) is "Restricted mode for evaluation harnesses: removes WebFetch and built-in tools that run commands or code." Safety caveat, word for word from the same row: "Hooks, plugins, and MCP servers you pass with flags can still run commands." To keep a removed tool, name it individually in `--tools`. It confines built-in file tools to the working directories and some of Claude Code's own files, loads only managed settings and `--settings`, and refuses `bypassPermissions` and new cloud sessions (the row links errors.md#cloud-sessions-cannot-be-created-from-a-restricted-session). Correction 2026-12-01: the earlier wording "an evaluation harness drives `claude` on a shared machine" is not in the CLI reference row (re-opened); it is withdrawn. `--disallowedTools "mcp__*"` removes every MCP tool; `--tools ""` disables all built-in tools (MCP tools unaffected). https://code.claude.com/docs/en/cli-reference
102. Cloud scheduled tasks: GitHub credentials "never enter the session VM"; the VM holds a short-lived session-scoped credential and GitHub traffic goes through an Anthropic proxy; the proxy rejects branch deletions and non-branch pushes; branch protection and rulesets apply, and a rule that the connected access can bypass does not block a push. Network access is limited by default and can be disabled or limited to domains. https://code.claude.com/docs/en/security
103. Untrusted text from the cloud API trigger is wrapped in a block labelled untrusted data (see fact 53). The GitHub-trigger section lists PR, issue and release events whose titles and bodies are written by other people; the pages opened do not say how Claude treats them, so treat them as untrusted input (section 7c). https://code.claude.com/docs/en/routines.md

### 1f. Deepening: fleet observability, cost aggregation, concurrency and rate limits (added 2026-11-27, deepening)

104. Enable OpenTelemetry (OTel) export with `CLAUDE_CODE_ENABLE_TELEMETRY=1` ("required"), then pick exporters: `OTEL_METRICS_EXPORTER` (`otlp`, `prometheus`, `console`, `none`) and `OTEL_LOGS_EXPORTER` (`otlp`, `console`, `none`); `OTEL_EXPORTER_OTLP_PROTOCOL` (`grpc`, or `http/protobuf` default for an http(s) endpoint), `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS`. Defaults: metrics export every 60000 ms (`OTEL_METRIC_EXPORT_INTERVAL`), logs every 5000 ms (`OTEL_LOGS_EXPORT_INTERVAL`). Check setup with the metric `claude_code.session.count`. https://code.claude.com/docs/en/monitoring-usage
105. Metrics: `claude_code.session.count`, `claude_code.lines_of_code.count`, `claude_code.pull_request.count`, `claude_code.commit.count`, `claude_code.cost.usage` (USD, "incremented after each API request"), `claude_code.token.usage` (`type` is `input`, `output`, `cacheRead` or `cacheCreation`), `claude_code.code_edit_tool.decision`, `claude_code.active_time.total`. https://code.claude.com/docs/en/monitoring-usage
106. Events (need `OTEL_LOGS_EXPORTER`): `claude_code.user_prompt`, `claude_code.assistant_response`, `claude_code.tool_result` (`tool_name`, `success`, `duration_ms`), `claude_code.api_request` (`model`, `cost_usd`, `duration_ms`, token counts, `request_id`), `claude_code.api_error` (`error`, `status_code`, `attempt`, `request_id`), `claude_code.api_refusal` (when `stop_reason: "refusal"`), `claude_code.tool_decision` (`decision`, `source`). Every event carries `prompt.id` and `event.sequence` (counted per process, not per session). The remainder of the events list was past the read limit. https://code.claude.com/docs/en/monitoring-usage
107. Cardinality controls: `OTEL_METRICS_INCLUDE_SESSION_ID` (default true), `OTEL_METRICS_INCLUDE_VERSION` (false), `OTEL_METRICS_INCLUDE_ACCOUNT_UUID` (true), `OTEL_METRICS_INCLUDE_ENTRYPOINT` (false), `OTEL_METRICS_INCLUDE_RESOURCE_ATTRIBUTES` (true), `OTEL_METRICS_INCLUDE_REPOSITORY` (false, v2.1.269+). "Lower cardinality generally means better performance and lower storage costs but less granular data". https://code.claude.com/docs/en/monitoring-usage
108. Traces are beta and off by default: set `CLAUDE_CODE_ENABLE_TELEMETRY=1` and `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`, plus `OTEL_TRACES_EXPORTER`. Spans: `claude_code.interaction`, `claude_code.llm_request`, `claude_code.tool` (children `claude_code.tool.blocked_on_user`, `claude_code.tool.execution`), `claude_code.hook`. `claude_code.hook` requires detailed beta tracing (`ENABLE_BETA_TRACING_DETAILED=1` and `BETA_TRACING_ENDPOINT`), which also changes where logs and traces go (observability page, opened 2026-12-01). Agent SDK and `claude -p` runs read `TRACEPARENT` and `TRACESTATE` from the environment so a run joins the caller's trace; interactive sessions ignore them. https://code.claude.com/docs/en/monitoring-usage and https://code.claude.com/docs/en/agent-sdk/observability
109. Short-lived runs: the CLI batches telemetry; on a clean exit it tries to flush, bounded by a short timeout; if the process is killed, buffered data is lost. Docs example sets `OTEL_METRIC_EXPORT_INTERVAL`, `OTEL_LOGS_EXPORT_INTERVAL`, `OTEL_TRACES_EXPORT_INTERVAL` to `1000`. Export failures are silent by default; `CLAUDE_CODE_OTEL_DIAG_STDERR=1` (v2.1.179+) surfaces them. For the SDK, do not use the `console` exporter because stdout is the message channel. https://code.claude.com/docs/en/agent-sdk/observability
110. Tag a fleet: `OTEL_SERVICE_NAME` (default `claude-code`) and `OTEL_RESOURCE_ATTRIBUTES` (for example `service.version=1.4.0,deployment.environment=production`); percent-encode values because commas, spaces and equals signs are reserved. Content is off by default; opt-in flags `OTEL_LOG_USER_PROMPTS=1`, `OTEL_LOG_TOOL_DETAILS=1`, `OTEL_LOG_TOOL_CONTENT=1`, `OTEL_LOG_RAW_API_BODIES`. https://code.claude.com/docs/en/agent-sdk/observability
111. Cost aggregation sources: per run, `total_cost_usd` on the result (a client-side estimate, fact 17); fleet-wide, the `claude_code.cost.usage` metric; for billing truth, the Console Cost page and workspace spend limits, the Claude Code Analytics API (needs an Admin API key) and, on Bedrock, Vertex or Foundry, your cloud billing. The costs page says OTel "is the only option that streams per-user token and cost metrics into your own observability stack in near real time". The docs do not describe an alerting recipe; alert rules are your own design (section 7c). https://code.claude.com/docs/en/costs.md and https://code.claude.com/docs/en/agent-sdk/cost-tracking
112. Rate limits across many jobs: Console rate limits are organization-level. The costs page gives per-user TPM and RPM planning numbers by team size (for example 1-5 users 200k-300k TPM and 5-7 RPM; 100-500 users 15k-20k TPM and 0.37-0.47 RPM), says limits "apply at the organization level, not per individual user", and notes Claude Code traffic in the auto-created "Claude Code" workspace counts toward the organization's limits; you can set a lower rate limit on that workspace to protect other production workloads. https://code.claude.com/docs/en/costs.md
113. Retry behaviour: the errors page says Claude Code retries transient failures up to 10 times with exponential backoff. In a stream each retry is announced by `system/api_retry` with `attempt`, `max_retries`, `retry_delay_ms`, `error_status`, `error` (full list: `authentication_failed`, `oauth_org_not_allowed`, `account_on_hold`, `billing_error`, `rate_limit`, `overloaded`, `invalid_request`, `model_not_found`, `server_error`, `max_output_tokens`, `cloud_credential_error`, `unknown`). Subscription users see usage-limit messages such as `You've hit your session limit` / `You've hit your weekly limit`, shared across models. https://code.claude.com/docs/en/errors.md (characters 0 to 100,000) and https://code.claude.com/docs/en/headless
114. Hosting limits for many concurrent runs: one agent session maps to one `claude` subprocess; "1 GiB RAM, 5 GiB disk, and 1 CPU per agent is a reasonable starting point"; `agents per host = (host RAM - overhead) / (per-session RAM ceiling)`, measured by recording peak RSS. Known limitations table: no top-level session timeout (use `maxTurns` / `max_turns`), memory growth over long sessions (cap length or recycle), "Large parallel-subagent fanouts can hit rate limits" (use smaller batches), no per-subagent wall-clock deadline. Anthropic token cost "typically dominates container infrastructure cost by an order of magnitude or more". https://code.claude.com/docs/en/agent-sdk/hosting

### 1g. Deepening: GitHub trigger for cloud scheduled tasks (added 2026-11-27, deepening)

115. A GitHub trigger starts a new session when a matching event occurs on a connected repository; "Claude Code doesn't reuse sessions across events, so two PR updates produce two independent sessions." Supported events: Pull request (opened, closed, assigned, labeled, synchronized or otherwise updated), Release (created, published, edited, deleted), Issue (opened, edited, closed, reopened, labeled, assigned or otherwise updated). You can pick one action such as `pull_request.opened` or all actions in a category. https://code.claude.com/docs/en/routines.md
116. Setup: the Claude GitHub App must be installed on the repository; the web UI prompts for it. `/web-setup` grants clone access but "does not install the Claude GitHub App and does not enable webhook delivery". From the CLI, install the app from the GitHub App page first, then ask `/schedule add a GitHub trigger to my nightly review for pull requests opened in acme/webapp` (v2.1.225+). https://code.claude.com/docs/en/routines.md
117. PR filters (all conditions must match): Author, Title, Body, Base branch, Head branch, Labels, Is draft, Is merged. Operators: equals, contains, starts with, is one of, is not one of, matches regex. Regex tests the whole field value: to match titles containing `hotfix` write `.*hotfix.*`; for plain substring use `contains`. https://code.claude.com/docs/en/routines.md
118. "GitHub webhook events are subject to per-task and per-account hourly caps. Events beyond the limit are dropped until the window resets." The numeric caps for GitHub events were not found in the text read. https://code.claude.com/docs/en/routines.md

## 2. Setup facts

- Install (macOS, Linux, WSL): `curl -fsSL https://claude.ai/install.sh | bash`. Verify with `claude --version` (docs show output like `2.1.211 (Claude Code)`). `claude doctor` prints install and settings diagnostics. https://code.claude.com/docs/en/setup
- Other installs: `brew install --cask claude-code`; npm `npm install -g @anthropic-ai/claude-code@latest` (needs Node.js 22 or later; do not use sudo). https://code.claude.com/docs/en/setup
- Account: Claude Code needs a Pro, Max, Ultra, Team, Enterprise or Console account; the free claude.ai plan has no Claude Code access. https://code.claude.com/docs/en/setup
- Authentication for scripts: `ANTHROPIC_API_KEY` (Console key, pay per use, works with `--bare`), or `claude setup-token` then `CLAUDE_CODE_OAUTH_TOKEN` (subscription, not read by `--bare`). Precedence puts `ANTHROPIC_API_KEY` above `CLAUDE_CODE_OAUTH_TOKEN`. `claude auth status` exits 0 if logged in, 1 if not. https://code.claude.com/docs/en/authentication and https://code.claude.com/docs/en/cli-reference
- Model: `--model` takes an alias (`sonnet`, `opus`, `haiku`) or a full name; the CLI reference example is `claude --model claude-sonnet-5`. https://code.claude.com/docs/en/cli-reference
- Optional helper: `jq` for parsing JSON output (docs use it in every example). https://code.claude.com/docs/en/headless
- Optional Python route (Agent SDK): `python3 -m venv .venv`, `source .venv/bin/activate`, `pip install claude-agent-sdk`. Using system Python can fail with `error: externally-managed-environment`. The SDK bundles a native Claude Code binary. https://code.claude.com/docs/en/agent-sdk/python (cut off) and https://code.claude.com/docs/en/agent-sdk/agent-loop
- Cost: every run calls a model and is billed (API key) or uses plan allowance (subscription). Set `--max-turns` and `--max-budget-usd` on every scripted run. https://code.claude.com/docs/en/cli-reference
- Flags needing a minimum Claude Code version: `--permission-prompts` v2.1.259; v2.1.302: `claude -p` with no permission mode set starts in Manual (`default`) mode; calls needing approval are denied unless an allow rule, hook, `canUseTool` callback or `--permission-prompt-tool` approves them; cap-enforcement for subagents under `--max-budget-usd` v2.1.217. https://code.claude.com/docs/en/headless, https://code.claude.com/docs/en/cli-reference

### 2b. Setup facts for scheduled and unattended runs (added 2026-11)

- Cloud scheduled tasks need a claude.ai login (Pro, Max, Ultra, Team or Enterprise plan), not an API key, plus GitHub access for the repository (Claude GitHub App or the other methods the docs list). Team and Enterprise owners can turn the feature off in organization settings. https://code.claude.com/docs/en/routines.md and https://code.claude.com/docs/en/best-practices
- Create one: `/schedule daily PR review at 9am` in a Claude Code session, or at https://claude.ai/code/routines. https://code.claude.com/docs/en/routines.md
- `/loop` needs only an open Claude Code session; no extra install. Disable with `CLAUDE_CODE_DISABLE_CRON=1`. https://code.claude.com/docs/en/scheduled-tasks.md
- Desktop scheduled tasks need Claude Desktop 1.1.5368 or later and the app open with the computer awake ("Keep computer awake" setting available). https://code.claude.com/docs/en/desktop-scheduled-tasks
- GitHub Actions route: install the Claude GitHub App or run `/install-github-app` (github.com repositories only; needs repository admin access); add secret `ANTHROPIC_API_KEY` (Console key) or `CLAUDE_CODE_OAUTH_TOKEN` (from `claude setup-token`); workflow file in `.github/workflows/`. Costs: GitHub Actions minutes plus API tokens (or subscription usage with an OAuth token). https://code.claude.com/docs/en/github-actions
- Machine-local scheduling with the operating system's cron or launchd is not described in the pages opened for this addition; see section 7b.
- Model IDs seen in the GitHub Actions page examples: `claude-sonnet-5`, `claude-opus-5-5` (as `--model` values in `claude_args`). https://code.claude.com/docs/en/github-actions

### 2c. Setup facts for the deepening topics (added 2026-11-27, deepening)

- Version gates for flags in this section: `--mcp-config` wait v2.1.221; `--agents` validation v2.1.242, file form v2.1.281; combined flag-plus-file system prompt v2.1.283; `__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__` v2.1.275; `--system-prompt-snapshot` v2.1.257; `--restricted` v2.1.248; `--forward-subagent-text` v2.1.211; `--permission-prompt-tool` "requires user interaction" restriction v2.1.199; `claude auth status` sign-in end line v2.1.318; `OTEL_METRICS_INCLUDE_REPOSITORY` v2.1.269; `CLAUDE_CODE_OTEL_DIAG_STDERR` v2.1.179; GitHub trigger from the CLI v2.1.225. Sources: https://code.claude.com/docs/en/cli-reference, https://code.claude.com/docs/en/headless, https://code.claude.com/docs/en/authentication, https://code.claude.com/docs/en/monitoring-usage, https://code.claude.com/docs/en/agent-sdk/observability, https://code.claude.com/docs/en/routines.md
- OTel needs a collector or backend that accepts OTLP (the docs' examples use `http://localhost:4317` for gRPC and `http://collector.example.com:4318` for `http/protobuf`). Nothing else to install in Claude Code itself. https://code.claude.com/docs/en/monitoring-usage and https://code.claude.com/docs/en/agent-sdk/observability
- A prompt or schema file for the system-prompt flags needs only a text file on disk (for example `./style.md`). https://code.claude.com/docs/en/cli-reference
- GitHub trigger: Claude GitHub App at https://github.com/apps/claude installed on the repository; plan Pro, Max, Ultra, Team or Enterprise (research preview). https://code.claude.com/docs/en/routines.md
- Docker (optional) for the hardened-container exercise; `anthropics/sandbox-runtime` (optional) for lighter isolation. https://code.claude.com/docs/en/agent-sdk/secure-deployment
- Running from OS cron or launchd: no official page opened covers it. Facts that matter, each from the authentication page: credentials can be in the macOS Keychain or in `~/.claude/.credentials.json`; `ANTHROPIC_API_KEY` is "always used when present" in `-p`; `CLAUDE_CODE_OAUTH_TOKEN` is the documented route "where browser login isn't available". https://code.claude.com/docs/en/authentication

## 3. Reference code

### A. Structured output from a script (jq extraction)

Source: https://code.claude.com/docs/en/headless

```bash
claude -p "Extract function names from auth.py" \
  --output-format json \
  --json-schema '{"type":"object","properties":{"functions":{"type":"array","items":{"type":"string"}}},"required":["functions"]}' \
  | jq '.structured_output'
```

Changes: Unchanged (the docs show this as the second command in a tip block; the leading `# Extract structured output` comment was dropped).

### B. Capture a session ID and resume

Source: https://code.claude.com/docs/en/headless

```bash
session_id=$(claude -p "Start a review" --output-format json | jq -r '.session_id')
claude -p "Continue that review" --resume "$session_id"
```

Changes: Unchanged.

### C. Unattended run with no permission prompts

Source: https://code.claude.com/docs/en/headless

```bash
claude -p "Update the dependency pins and run the tests" --permission-mode auto --permission-prompts none
```

Changes: Unchanged. (Requires Claude Code v2.1.259 or later. The learner should add `--max-turns` and `--max-budget-usd` themselves; that is not in the docs sample.)

### D. Scheduled run in GitHub Actions (added 2026-11)

Source: https://code.claude.com/docs/en/github-actions

```yaml
name: Daily Report
on:
  schedule:
    - cron: "0 9 * * *"
jobs:
  report:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      issues: read
      id-token: write
    steps:
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: "Generate a summary of yesterday's commits and open issues"
          claude_args: |
            --model claude-opus-5-5
            --allowedTools "mcp__github__list_commits,mcp__github__list_issues"
```

Changes: Unchanged. (The learner should add `--max-turns` to `claude_args`; the same page lists it as a cost control but it is not in this sample.)

### E. Stop hook that blocks "done" until a check passes (added 2026-11)

Source: https://code.claude.com/docs/en/best-practices (saved as `.claude/settings.json`)

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "pnpm tsc --noEmit 1>&2 || exit 2" }
        ]
      }
    ]
  }
}
```

Changes: Unchanged. (A Python course repo would swap in its own check command, for example a test command; that swap is the learner's task and is not in the docs.)

### F. Unattended batch loop with a verdict (added 2026-11)

Source: https://code.claude.com/docs/en/best-practices

```bash
for file in $(cat files.txt); do
  claude --bare -p "Migrate $file to the new logger API and commit. Reply OK or FAIL." \
    --allowedTools "Read,Edit,Bash(git add *),Bash(git commit *)" \
    --permission-mode dontAsk \
    --max-turns 20
done
```

Changes: Unchanged.

### G. Streaming JSON with partial tokens (added 2026-11-27, deepening)

Source: https://code.claude.com/docs/en/headless

```bash
claude -p "Write a poem" --output-format stream-json --verbose --include-partial-messages | \
  jq -rj 'select(.type == "stream_event" and .event.delta.type? == "text_delta") | .event.delta.text'
```

Changes: Unchanged.

### H. Load only the MCP servers you name, with a permission-prompt tool (added 2026-11-27, deepening)

Sources: https://code.claude.com/docs/en/cli-reference (the two commands are separate examples in the flag table)

```bash
claude --strict-mcp-config --mcp-config ./mcp.json
claude -p --mcp-config ./mcp.json --permission-prompt-tool mcp__permissions__approve "query"
```

Changes: Unchanged, except the first line is shown here without `-p` and without a prompt, exactly as the reference shows it. The `./mcp.json` file and the `permissions` server that exposes an `approve` tool are the docs' placeholders; the pages opened do not give their contents.

### I. Append a prompt file and inline text; inline subagents (added 2026-11-27, deepening)

Sources: https://code.claude.com/docs/en/cli-reference

```bash
claude -p --append-system-prompt-file ./style.md --append-system-prompt "Always reply in French" "Summarize README.md"
claude --agents '{"reviewer":{"description":"Reviews code","prompt":"You are a code reviewer"}}'
```

Changes: Unchanged (two separate examples from the same page).

### J. Hardened container for an agent run (added 2026-11-27, deepening)

Source: https://code.claude.com/docs/en/agent-sdk/secure-deployment

```bash
docker run \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  --security-opt seccomp=/path/to/seccomp-profile.json \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,size=100m \
  --tmpfs /home/agent:rw,noexec,nosuid,size=500m \
  --network none \
  --memory 2g \
  --cpus 2 \
  --pids-limit 600 \
  --user 1000:1000 \
  -v /path/to/code:/workspace:ro \
  -v /var/run/proxy.sock:/var/run/proxy.sock:ro \
  agent-image
```

Changes: Unchanged. (Paths, `seccomp-profile.json`, the proxy socket and `agent-image` are the docs' placeholders. Note a read-only `/workspace` means the agent cannot edit code.)

### K. OpenTelemetry environment for a scripted fleet (added 2026-11-27, deepening)

Source: https://code.claude.com/docs/en/agent-sdk/hosting and https://code.claude.com/docs/en/agent-sdk/observability

```bash
CLAUDE_CODE_ENABLE_TELEMETRY=1
CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1
OTEL_TRACES_EXPORTER=otlp
OTEL_METRICS_EXPORTER=otlp
OTEL_LOGS_EXPORTER=otlp
OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
OTEL_EXPORTER_OTLP_ENDPOINT=http://collector.example.com:4318
```

Changes: Unchanged (hosting page `.env` block). The observability page adds `OTEL_METRIC_EXPORT_INTERVAL`, `OTEL_LOGS_EXPORT_INTERVAL` and `OTEL_TRACES_EXPORT_INTERVAL` set to `1000` for short tasks; that is a separate sample there, not merged here.

## 4. Versions

Checked 2026-11-25.

- Claude Code npm package `@anthropic-ai/claude-code` latest: 2.1.332 (registry.npmjs.org/@anthropic-ai/claude-code/latest, opened this run). The setup page's example output `2.1.211 (Claude Code)` is only an example. https://registry.npmjs.org/@anthropic-ai/claude-code/latest and https://code.claude.com/docs/en/setup
- Highest version number named in the CLI reference: v2.1.328 (`--correlation-id`). https://code.claude.com/docs/en/cli-reference
- Python Agent SDK package name: `claude-agent-sdk`. TypeScript: `@anthropic-ai/claude-agent-sdk`. No package version numbers were shown on the pages read. https://code.claude.com/docs/en/agent-sdk/python and https://code.claude.com/docs/en/agent-sdk/agent-loop
- Docs site: https://code.claude.com/docs/en (the older docs path redirects here).

### 4b. Versions seen in the deepening pages (added 2026-11-27, deepening)

Checked 2026-11-27. These are minimum-version statements on the pages, not current-release checks; the npm latest was not re-queried (2.1.332 on 2026-11-25 stands).
- Highest Claude Code version named in the CLI reference flag table: v2.1.328 (`--correlation-id`, `--metadata`). https://code.claude.com/docs/en/cli-reference
- Agent SDK minimums named: Python `claude-agent-sdk` 0.1.80 or later (for `updated_permissions` in a `can_use_tool` result); TypeScript Agent SDK v0.3.268 or later (`suppressAlwaysAllowRule`); TypeScript v0.3.234 and Python v0.2.140 or later for `CLAUDE_CODE_PROJECT_DIR_NAME`. https://code.claude.com/docs/en/agent-sdk/user-input and https://code.claude.com/docs/en/agent-sdk/hosting
- Hosting page runtime floors: Python 3.10+ for the Python SDK, Node.js 18.14+ for the TypeScript SDK; the SDKs bundle a native Claude Code binary pinned to the SDK package version, so "updating the SDK is how you update the CLI". The SDK follows semver. https://code.claude.com/docs/en/agent-sdk/hosting
- Routines `/fire` beta header still `experimental-cc-routine-2026-04-01`. https://code.claude.com/docs/en/routines.md

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Run Claude Code programmatically (headless) | https://code.claude.com/docs/en/headless | `-p`, output formats, `--json-schema`, `--bare`, permissions in unattended runs, sessions, signals, jq examples | 3.4 | 40 min | Essential |
| CLI reference | https://code.claude.com/docs/en/cli-reference | Every flag: `--max-turns`, `--max-budget-usd`, `--allowedTools`, `--permission-mode`, `--no-session-persistence`, `--fallback-model` | 3.1 | 25 min (search, do not read end to end) | Essential |
| Get structured output from agents | https://code.claude.com/docs/en/agent-sdk/structured-outputs | Schema validation, `StructuredOutput` tool, error handling, Pydantic example | 1.3 | 20 min | Essential |
| How the agent loop works (Handle the result) | https://code.claude.com/docs/en/agent-sdk/agent-loop | Result subtypes, turns, budget headroom, `stop_reason` | 3.2 | 25 min | Essential |
| Permission modes | https://code.claude.com/docs/en/permission-modes | What `-p` starts in, `dontAsk`, `auto`, `bypassPermissions` (page cut off after 100,000 characters) | 3.4 | 20 min | Optional |
| Track cost and usage | https://code.claude.com/docs/en/agent-sdk/cost-tracking | `total_cost_usd` is an estimate, failed-run cost, accumulating across calls | none | 15 min | Optional |

### 5b. Resources for scheduled and unattended runs (added 2026-11)

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Automate work with scheduled tasks (cloud) | https://code.claude.com/docs/en/routines.md | Triggers, `/schedule`, History, permissions in a run, limits, `/fire` API | 3.5 core | 30 min (include the GitHub-trigger section, lesson 3.19) | Essential |
| Run prompts on a schedule (`/loop`, cron tools) | https://code.claude.com/docs/en/scheduled-tasks.md | Comparison table, `/loop`, jitter, expiry, limits | none | 20 min | Essential |
| Best practices: "Give Claude a check to run" and "Let Claude run without you" | https://code.claude.com/docs/en/best-practices | Five questions, `Stop` hook, evidence, scripts, schedules | 3.4 | 25 min | Essential |
| Claude Code GitHub Actions (Run on a schedule) | https://code.claude.com/docs/en/github-actions | Cron workflow, secrets, tool grants, cost controls | basic GitHub Actions | 20 min | Essential |
| Schedule recurring tasks in Claude Code Desktop | https://code.claude.com/docs/en/desktop-scheduled-tasks | Local scheduled tasks, missed runs, history | Claude Desktop | 15 min | Optional |
| Permission modes (auto mode section) | https://code.claude.com/docs/en/permission-modes | Auto mode classifier, thresholds in `-p` | 3.4 | 15 min | Optional |

### 5c. Resources for the deepening topics (added 2026-11-27, deepening)

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| CLI reference (flag table and System prompt flags) | https://code.claude.com/docs/en/cli-reference | `--input-format`, `--include-partial-messages`, `--mcp-config`, `--strict-mcp-config`, `--agents`, `--system-prompt-file`, `--append-system-prompt-file`, `--session-id`, `--permission-prompt-tool`, `--restricted` | 3.1 | 25 min (flag table rows only) | Essential |
| Securely deploying AI agents | https://code.claude.com/docs/en/agent-sdk/secure-deployment | Prompt-injection threat model, least privilege, hardened Docker, egress proxy, credential proxy, isolation comparison | 3.4 | 30 min | Essential |
| Security (Claude Code) | https://code.claude.com/docs/en/security | Built-in protections, untrusted-content best practices, cloud-run security | 3.4 | 15 min | Essential |
| Monitoring (OpenTelemetry) | https://code.claude.com/docs/en/monitoring-usage | Enabling OTel, metric and event names, cardinality variables, traces (page cut off after 100,000 characters) | none | 30 min | Essential |
| Observability with OpenTelemetry (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/observability | Flush for short runs, `TRACEPARENT`, tagging, sensitive-data flags | OTel basics | 20 min | Optional |
| Hosting the Agent SDK | https://code.claude.com/docs/en/agent-sdk/hosting | One subprocess per session, sizing formula, limitations, multi-tenant isolation | none | 20 min | Optional |
| Manage costs effectively | https://code.claude.com/docs/en/costs.md | Rate-limit planning table, workspace limits, cost sources for fleets | none | 15 min (read "Rate limit recommendations" and "Manage costs for your organization") | Optional |
| Handle approvals and user input | https://code.claude.com/docs/en/agent-sdk/user-input | `canUseTool` allow/deny shapes, pending-forever warning, `defer` | 6.1 ideas | 20 min | Optional |
| Send messages to a running agent (streaming input) | https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode | User-message object shape, result per response, `interrupt()` | none | 15 min | Optional |

## 6. Maturity

Emerging. `claude -p` with `--output-format json` and `--allowedTools` is a stable, documented interface, and the docs call `--bare` the recommended mode for scripts. But the docs show the surface still changing: `--bare` "will become the default for `-p` in a future release"; the `-p` default permission mode changed in v2.1.302; `--permission-prompts` arrived in v2.1.259; before v2.1.205 an invalid `--json-schema` was silently ignored; before v2.1.277 resumed sessions started their cost totals at zero. Version numbers move quickly (2.1.332 on the date above). Pin a version and recheck flags before each use.

### 6b. Maturity of the scheduled-run addition (added 2026-11)

Emerging. The routines page says scheduled tasks are in "research preview" and that behavior, limits and the API surface may change; the `/fire` endpoint ships under a dated beta header; the feature was renamed from "routines"; `/loop` expiry changed from 7 to 30 days at v2.1.330. GitHub Actions scheduling (`anthropics/claude-code-action@v1` with a `schedule` trigger) is the most stable of the routes, since GitHub's cron is long established. Verifying with tests, a `Stop` hook and human sign-off is Established engineering practice; the Claude-specific hook and `/goal` mechanics are Emerging.

### 6c. Maturity of the deepening topics (added 2026-11-27, deepening)

- `--mcp-config`, `--strict-mcp-config`, `--agents`, system prompt file flags, `--session-id`: Established as documented flags, but many have version gates (see 2c), so Emerging for pinning purposes.
- `--input-format stream-json`: Experimental for hand-written clients, because the CLI stdin contract is not documented (fact 68); the SDK wraps it.
- `--permission-prompt-tool`: Emerging. The return contract is now documented (fact 119) but has changed between versions (the `updatedInput: {}` requirement applied from v2.1.86 through v2.1.206), and the CLI reference ships only a placeholder example, no working server. Pin the version and test the tool with a stub run.
- OpenTelemetry metrics and events: Emerging; traces are labelled beta and "Span names and attributes may change between releases".
- Container, proxy and least-privilege patterns: Established engineering practice; the Claude-specific wiring (`ANTHROPIC_BASE_URL`, `--restricted`) is Emerging.
- GitHub triggers for cloud scheduled tasks: Experimental (research preview).

## 7. Team advice, not from the docs

- Treat every scripted run as three checks: the process exit code, then the result `is_error` and `subtype`, then the presence of `structured_output` (plus your own schema validation). Any one alone misses failures.
- Always set `--max-turns` and `--max-budget-usd` and a wall-clock `timeout` around the process. The docs give no default limit.
- Validate `structured_output` again in your own code (for example with the 1.3 schema or a Pydantic model); `format` is not enforced and the model output is still untrusted input.
- Retry only failures that are likely transient (rate limit, overloaded, network). Do not retry `error_max_turns` blindly with the same limits or `error_max_budget_usd`; both will repeat the cost.
- Pass a small, explicit allow list instead of `bypassPermissions`. Use a throwaway working directory or container for any run that edits files.
- Log the `session_id`, exit code, subtype and `total_cost_usd` of every run, but never the API key or token.
- Keep prompts in files under version control and pass context by stdin, so a run can be replayed.
- Do not parse the `result` text with regexes when you need data; use `--json-schema`.
- Practice exercise idea: a Bash or Python wrapper that runs against a mock repo, validates the output, and returns distinct exit codes for "bad output", "limit hit" and "auth failure". For a fallback when the learner has no paid access, use a stub script that prints canned JSON in the same shape, for the parsing and failure-handling parts only.

### 7b. Team advice for scheduled and unattended runs, not from the docs (added 2026-11)

- Teach the check after the run as separate code, not as Claude's own words: a verifier script that reads the run's JSON, then independently re-runs the tests or diffs the output, and exits non-zero on mismatch. Claude's "OK" is a claim, not evidence.
- Make a scheduled run write a result file (report, JSON, a git branch) and a heartbeat record on every run, including failures; alert on a missing record, because a silently skipped schedule (machine asleep, GitHub connection expired, 60-day inactivity pause) looks the same as "nothing happened".
- For the learner's hands-on lab, the cheapest route that needs no cloud account is a local script plus OS cron (or launchd on macOS) calling `claude -p --bare ... --max-turns --max-budget-usd` with `ANTHROPIC_API_KEY` set in the script's environment, since cron jobs do not load your shell profile. The docs opened here do not cover this route; flag it as the learner's own design and test it with a stub script first.
- Use a fresh clone, throwaway branch or worktree for write runs, and let a person merge. Plant a known failing test and check that the verifier catches it (a fault-injection check of the checker).
- Pin the permission mode and tool list in the script rather than relying on defaults; the `-p` default changed at v2.1.302.
- Idempotence: design the prompt so a re-run or catch-up run does no harm (for example, "if a branch for today already exists, stop").

### 7c. Team advice for the deepening topics, not from the docs (added 2026-11-27, deepening)

- Treat stdin `stream-json` as a protocol you reverse-engineer: have the learner capture one real exchange (SDK in, or a recorded session) before writing a client, and pin the Claude Code version. The shape in fact 69 is a starting guess for the CLI, not a documented contract.
- Prompt injection in unattended runs: any text a scheduled job reads (issue bodies, PR titles, web pages, tool output) can carry instructions, and nobody is there to refuse. Use the three-part check: can it read private data, can it see untrusted text, can it send data out. Remove at least one, and prefer removing egress (no network, or a domain allowlist) because it is the one the docs show as enforced outside the model. The secure-deployment page links Simon Willison's "lethal trifecta" article under further reading; this framing is that article's, not the docs' text, and that article was not opened.
- Least-privilege token: use a dedicated API key per job type from a Console workspace with its own spend limit and rate limit, a repository-scoped GitHub token with only the permissions the task needs, and a read-only mount unless the job must edit. Rotate on a schedule shorter than the one-year `setup-token` life.
- Alerts that need no new tooling: compare each run's `total_cost_usd` and `num_turns` to a rolling baseline and alert on a run above a multiple of the median; alert on any `is_error: true`, any non-`success` subtype, and on a missing run (heartbeat). OTel gives the same signals fleet-wide through `claude_code.cost.usage` and `claude_code.api_error` events. The thresholds are your choice.
- Concurrency: cap parallel `claude -p` jobs with a worker pool (for example 4) sized from your organization's TPM and RPM, not from CPU; add jitter before starting a batch and treat `rate_limit` or `overloaded` retries as a signal to lower the cap. Run no more than one job at a time per working directory and per session ID.
- Use `--session-id` with a UUID you generate and log, so a failed run can be found and resumed without parsing output; reuse of a given ID across concurrent jobs is not something the pages opened address, so avoid it.
- For cron or launchd, set `PATH`, `HOME`, `ANTHROPIC_API_KEY` and the working directory explicitly in the job, redirect stdout and stderr to a dated log file, and test with the stub script before using the real model. Whether a cron job can reach the macOS Keychain is not documented; avoid depending on it by using an environment variable credential.
- Treat the GitHub trigger as opt-in only for repositories you trust; add a filter (for example Is draft false, a label such as `claude-review`) so strangers' pull requests cannot start paid sessions.

## 8. Could not verify

- The full JSON envelope printed by `claude -p --output-format json` (for example whether it has `type`, `subtype`, `is_error`, `num_turns`, `duration_ms` at the top level). The headless page names only `result`, `session_id`, `total_cost_usd`, `structured_output` and "metadata". The `ResultMessage` field list (subtype, is_error, num_turns, session_id, total_cost_usd, usage, result, structured_output, errors, permission_denials, stop_reason) comes from the Python SDK page and is probably the same, but the CLI page does not say so. Have the learner print one real result and read the keys.
- Exact process exit codes for each failure type (max turns, budget, auth, refusal). The docs say only "non-zero"; 143 for SIGTERM is stated. The SDK page says the process "exits with a nonzero code" on an error result.
- CLOSED 2026-11-27: the TypeScript `SDKResultMessage` definition was read (characters 60,000 to 160,000 of the TypeScript SDK page); see fact 76.
- The exact message printed for missing authentication in `-p` mode, and any wording of the `Reached maximum number of turns` text beyond what the agent-loop page quotes.
- The last part of the permission-modes page (about 22,000 characters) and of the Python SDK page (about 65,000 characters) were not read.
- Python and TypeScript Agent SDK package versions were not shown on pages opened.
- The 3.4 lesson file did not exist, so cross-references to its names (for example its settings file examples) are unchecked.

### 8b. Could not verify, scheduled-run addition (added 2026-11)

- Versions as of 2026-11-26: not re-checked; the npm figure in section 4 (2.1.332, checked 2026-11-25) stands. Version numbers named by the new pages: `/loop` 30-day expiry from v2.1.330; next-run times in `CronList` v2.1.299; `/schedule` run-history questions v2.1.227; GitHub trigger from the CLI v2.1.225; Desktop local tasks need Claude Desktop 1.1.5368. Each as stated on https://code.claude.com/docs/en/scheduled-tasks.md, https://code.claude.com/docs/en/routines.md and https://code.claude.com/docs/en/desktop-scheduled-tasks.
- The routines page's GitHub-trigger section (events, filters, hourly caps): events and filters were read on 2026-11-27 (facts 115 to 118); the numeric hourly caps for GitHub events were not found.
- The last 21,905 characters of the permission-modes page were not read.
- Anthropic Academy lessons named in the gap analysis (L01-A2 lessons 6 and 8, Claude Code 101 and in Action) and the L05-#15 scheduled-run course were not opened in this run.
- Whether `claude -p` run from OS cron or launchd has any documented behavior differences (environment, keychain, working directory): not found in the pages opened.
- Whether `/schedule` runs can be given an exit code or machine-readable result: not stated; the docs describe only History status and the run transcript.
- The Desktop page's flag about exact Desktop task file fields beyond `name` and `description` frontmatter was not checked.

### 8c. Could not verify, deepening (added 2026-11-27, deepening)

- The CLI `--input-format stream-json` stdin line format: no official page states it (fact 68). Not confirmed that it equals the SDK `SDKUserMessage` shape.
- The exact meaning of `--verbose` for `--output-format json` (as opposed to `stream-json`); only the one-line description and the paired examples were found.
- CLOSED 2026-12-01: the return contract of the `--permission-prompt-tool` MCP tool was read in errors.md (characters 400,000 to 500,000); see fact 119. Still not opened: the linked mcp.md section on raising a tool's output limit, and maintainer issue #1175 (never opened; not used).
- CLOSED 2026-12-01: the `--agents` JSON field list and the validation-skip options; see facts 120 and 121. Still not read: one-line meanings of each subagent frontmatter field (the fetch tool gave only the field names), and sub-agents.md characters 100,000 to 114,123.
- Whether the `--output-format json` envelope (non-stream) is the same object as `SDKResultMessage`; the TypeScript reference defines `SDKResultMessage` and the headless page links it for the stream `result` message only.
- The remaining characters of the TypeScript SDK page (0 to 60,000 and after 160,000) and of monitoring-usage (after 100,000), including later events and "Audit security events".
- Any official guidance on OS cron or launchd (environment, PATH, Keychain access, working directory), on alert thresholds for fleet cost or turns, and on concurrency limits for many parallel `claude -p` jobs beyond the org-level TPM and RPM table and the hosting-page sizing: not found.
- Numeric hourly caps for GitHub-trigger events (fact 118).
