# 3.5 Scripted runs: running Claude Code with no person at the keyboard

**Outcome:** you can run Claude Code from a script, capture structured output and handle failure. (Added 2026-11: you can also schedule a run and check its result afterwards.)

**Maturity:** **Emerging**. The core is stable and documented: `claude -p` with `--output-format json` and `--allowedTools`. But the surface is still moving. The docs say `--bare` "will become the default for `-p` in a future release". The default permission mode for `-p` changed in v2.1.302. `--permission-prompts` arrived in v2.1.259. The latest Claude Code version when this lesson was written was 2.1.332 (checked 2026-11-25). Pin a version and re-check the flags before each use. ([headless](https://code.claude.com/docs/en/headless), [permission modes](https://code.claude.com/docs/en/permission-modes), [npm registry](https://registry.npmjs.org/@anthropic-ai/claude-code/latest))

**Maturity of the scheduling material (added 2026-11):** **Emerging**. The cloud scheduled-tasks page calls the feature a "research preview" and says "Behavior, limits, and the API surface may change". The `/fire` endpoint ships under a dated beta header, the feature was renamed from "routines", and the `/loop` expiry changed from 7 to 30 days at v2.1.330. Scheduling through GitHub Actions is the most stable route, because GitHub's cron is long established. Checking work with tests, a `Stop` hook and a human sign-off is **Established** engineering practice. The Claude-specific hook and `/goal` mechanics are **Emerging**. ([routines](https://code.claude.com/docs/en/routines.md), [scheduled tasks](https://code.claude.com/docs/en/scheduled-tasks.md), [GitHub Actions](https://code.claude.com/docs/en/github-actions), [best practices](https://code.claude.com/docs/en/best-practices))

**Cost note:** this topic calls a model, so every run costs money (with an API key) or uses plan allowance (with a subscription). This lesson did not verify any price. Set a turn limit and a spend limit on every scripted run. ([CLI reference](https://code.claude.com/docs/en/cli-reference))

---

## 1. Why this matters

**In the job description**

- **R4** — "Integrate Claude Code into CI/CD pipelines for code review, test generation, refactoring, documentation, and migration tasks." CI/CD stands for continuous integration and continuous delivery. A CI/CD pipeline is an automated sequence of steps that tests and ships code. A pipeline has no person at the keyboard. It can only start a command, read what the command printed, and check whether it failed. This lesson teaches exactly those three things for Claude Code.

**In real systems**

In topics 3.1 to 3.4 you typed requests into Claude Code and answered its questions. A script cannot do that. Claude Code has a mode made for scripts, called **print mode**. The docs describe it as "the Agent SDK via the CLI". The **Agent SDK** is Claude Code's engine packaged as a command-line tool and as Python and TypeScript libraries. Print mode gives you the same tools, agent loop and context management as Claude Code, started from one command. ([headless](https://code.claude.com/docs/en/headless))

Later topics build on this lesson. Topic 13.4 puts a scripted run inside a CI pipeline. Module lab 3 asks for "a scripted run that writes a structured report". Keep your code from this topic.

### Scheduled and unattended runs (added 2026-11)

R4 also needs runs that start by themselves, at a set time, with nobody present. Scheduling raises a new problem. A run that nobody started and nobody watched can fail or be skipped without anyone knowing. The best-practices page says that for a session you were not watching, the evidence Claude gives you "is also the only evidence you have". So this lesson now also teaches how to schedule a run and how to check its work afterwards. ([best practices](https://code.claude.com/docs/en/best-practices))

---

## 2. Prerequisites

You need two earlier topics.

- **3.4 Settings, permission modes and permission rules.** You must know what a permission mode is, and how to write an allow rule such as `Bash(npm test)`. In a scripted run nobody can click "approve", so the rules do all the work.
- **1.3 JSON and JSON schemas.** You must be able to write a JSON schema by hand and read a JSON object. A scripted run returns JSON, and you describe the answer you want with a schema.

Topic 3.4 builds on 3.2 and 3.1, so this lesson also uses the agent loop, the built-in tools and sessions from those topics. It also uses an **environment variable**: a named value your shell passes to every program it starts. You need only two commands. `echo $ANTHROPIC_API_KEY` prints the value (empty if unset; avoid pasting that output anywhere). `unset ANTHROPIC_API_KEY` removes it from the current shell. Section 3.9 explains why this matters.

You also need:

- Claude Code installed. Check with `claude --version`. ([setup](https://code.claude.com/docs/en/setup))
- A paid account: Pro, Max, Ultra, Team, Enterprise or Console. The free claude.ai plan has no Claude Code access. ([setup](https://code.claude.com/docs/en/setup))
- Optional: `jq`, a small command-line program that picks fields out of JSON. The docs use it in every example. ([headless](https://code.claude.com/docs/en/headless))
- (Added 2026-11) For the scheduling sections: a claude.ai login on a Pro, Max, Ultra, Team or Enterprise plan for cloud scheduled tasks (not an API key), plus GitHub access to the repository. ([routines](https://code.claude.com/docs/en/routines.md), [best practices](https://code.claude.com/docs/en/best-practices)) The GitHub Actions route needs basic GitHub Actions knowledge and a secret `ANTHROPIC_API_KEY` or `CLAUDE_CODE_OAUTH_TOKEN`. ([GitHub Actions](https://code.claude.com/docs/en/github-actions)) The cheapest lab route needs only a local script and your operating system's cron. That route is this lesson's own design (see section 5, Part 5).

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Four words about programs

A script talks to a program through four channels. These are general terms, not Claude Code terms.

- **stdin** (standard input) — text fed into the program.
- **stdout** (standard output) — the program's normal output.
- **stderr** (standard error) — a second output channel, meant for error messages.
- **Exit code** (also called exit status) — one number the program hands back when it ends. By convention, 0 means success and anything else means failure.

A **pipe**, written `|`, connects the stdout of one program to the stdin of the next.

A **signal** is a message the operating system sends to a running process. **SIGTERM** asks a process to terminate. **SIGINT** is the interrupt you send with Ctrl+C. A process ended by SIGTERM conventionally exits with code 143. Section 6 shows what this means for Claude Code.

### 3.2 Print mode

**Print mode** runs Claude Code non-interactively. You add `-p` (or `--print`) to the `claude` command and give the prompt as text. Claude Code does the task, prints the result, and exits. ([headless](https://code.claude.com/docs/en/headless))

```bash
claude -p "Find and fix the bug in auth.py" --allowedTools "Read,Edit,Bash"
```

Command copied from the docs. Label: **learning prototype**. Source: [headless](https://code.claude.com/docs/en/headless)

Not run by the content team — you will run and verify it in the lab.

A run like this is often called a **headless** run or a **scripted** run. All three names mean the same thing here: no person is watching.

### 3.3 Output formats

The `--output-format` flag chooses what print mode prints. It has three values. ([headless](https://code.claude.com/docs/en/headless))

| Value | What you get |
|---|---|
| `text` | Plain text. This is the default. |
| `json` | One structured JSON object with the result, the session ID and metadata. |
| `stream-json` | Newline-delimited JSON: one JSON object per line, printed as the run goes, for real-time streaming. |

A script should use `json`. With `json`: ([headless](https://code.claude.com/docs/en/headless))

- the text answer is in the `result` field;
- the session ID is in `session_id`;
- an estimated cost is in `total_cost_usd`, with a per-model breakdown.

### 3.4 Structured output with a schema

The `result` field is still free text. If your script needs data, do not pull it out of that text. Ask for data.

`--json-schema '<schema>'`, used together with `--output-format json`, makes Claude Code return output validated against your JSON Schema. It works in print mode only. The validated data arrives in a separate field named `structured_output`. ([headless](https://code.claude.com/docs/en/headless), [CLI reference](https://code.claude.com/docs/en/cli-reference))

How it works inside: when a schema is set, Claude Code adds a tool named `StructuredOutput` that you never defined. The agent calls that tool to hand back its answer. The output is validated against the schema. On a mismatch the agent is prompted again. If validation does not succeed within the retry limit, the result is an error. ([structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs))

Three limits to know now:

- If the run ends without valid structured output, for example because Claude declined, the response has **no** `structured_output` field. Check that the field is present before you use it. ([headless](https://code.claude.com/docs/en/headless))
- An invalid schema stops the run with `Error: --json-schema is not a valid JSON Schema`, followed by the validator's diagnostic. ([headless](https://code.claude.com/docs/en/headless))
- The `format` keyword (for example `"format": "email"`) is accepted but not enforced. It is treated as an annotation. ([headless](https://code.claude.com/docs/en/headless))

### 3.5 How a run can end

A run can fail in several ways, and they show up in different places.

**The exit code.** Claude Code "exits with code 0 on success and a non-zero code when the run fails". ([headless](https://code.claude.com/docs/en/headless))

**Where the error text goes.** An invalid flag is reported on stderr before the run starts. A failure inside the run, such as missing authentication, is printed as the result on stdout. ([headless](https://code.claude.com/docs/en/headless)) So a failed run can still print a JSON result that is worth reading.

**The result subtype.** The Agent SDK docs describe the final result message. Its `subtype` field is "the primary way to check termination state". ([agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

| `subtype` | Meaning |
|---|---|
| `success` | The run finished normally. `result` is present. |
| `error_max_turns` | The run hit the turn limit. |
| `error_max_budget_usd` | The run hit the spend limit. |
| `error_during_execution` | An error interrupted the loop, for example a cancelled request. |
| `error_max_structured_output_retries` | No valid structured output within the retry limit. |

Source for the table: [agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop). The `result` field exists only on `success`.

**`success` is not enough.** A `success` subtype does not by itself mean there is an answer. The result also has an `is_error` field, and it can be `true` on `success`, for example when the final model request ended in an API error or a refusal. The docs say: treat the run as failed when `is_error` is `true` or `structured_output` is absent. ([structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs))

**`stop_reason`.** The result also says why the model stopped on its final turn. Common values are `end_turn` (finished), `max_tokens` (hit the output limit) and `refusal` (declined). To detect a refusal, check for `stop_reason == "refusal"`. ([agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**Even a failed run reports cost.** Every result subtype carries `total_cost_usd`, `usage`, `num_turns` and `session_id`. So you can track cost and resume after an error. One exception: after a session crash, the result is `error_during_execution` and the cost fields may be zeroed. ([agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**Partly verified (updated 2026-11-27, deepening).** The Agent SDK TypeScript reference defines the result message, and the headless page links that type for the `result` message in `stream-json` output. Section 3.12 lists its fields. The docs we checked still do not say that the single object printed by plain `--output-format json` is the same object. It probably is. In the lab, print one real result and read its keys before you rely on them. ([typescript reference](https://code.claude.com/docs/en/agent-sdk/typescript), [headless](https://code.claude.com/docs/en/headless))

### 3.6 Limits: turns and money

With no person watching, nobody will press stop. You set the stops in advance.

- `--max-turns N` limits the number of agentic turns. It works in print mode only. There is no limit by default. A **turn** is one pass of the loop. Count one turn for each pass with tool calls, plus one for the final text-only reply. Without that extra turn, the run ends with `error_max_turns` and no final answer. ([CLI reference](https://code.claude.com/docs/en/cli-reference), [agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `--max-budget-usd N` stops the run once the estimated spend reaches the amount. It works in print mode only. Spend can pass the cap by up to the cost of the last response, plus any running subagents (helper agents started by the main one, taught in module 4). Leave headroom. ([CLI reference](https://code.claude.com/docs/en/cli-reference), [agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

### 3.7 Permissions when nobody can answer

In topic 3.4, a call that needed approval showed you a prompt. In a scripted run there is nobody to answer it.

In Claude Code v2.1.302 or later, a `claude -p` run with no permission mode set starts in Manual mode (called `default` in SDK options). Calls that need approval are **denied**, unless an allow rule, a hook, a `canUseTool` callback or `--permission-prompt-tool` approves them. ([permission modes](https://code.claude.com/docs/en/permission-modes))

So you approve things in advance. The main ways:

- **Allow rules.** `--allowedTools "Bash(npm test)"` lists tools and commands that run without prompting. ([permission modes](https://code.claude.com/docs/en/permission-modes))
- **`--permission-mode dontAsk`.** This mode denies every call that would otherwise prompt. Calls that need no approval, and calls covered by allow rules, still run. The docs recommend it for CI pipelines and restricted environments where you pre-define what Claude may do. A few calls are denied even when an allow rule matches, such as `AskUserQuestion`, MCP tools marked `requiresUserInteraction` and reads from network paths; and an installed mod can still approve some calls. ([permission modes](https://code.claude.com/docs/en/permission-modes), [headless](https://code.claude.com/docs/en/headless))
- **`--permission-mode auto`.** A classifier reviews each call. ([permission modes](https://code.claude.com/docs/en/permission-modes))
- **`--permission-mode bypassPermissions`.** For isolated environments (CI, containers) only. ([agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

Three details about the rule flags:

- `--allowedTools` does **not** restrict which tools exist. It only says which ones run without prompting. To restrict the tool set, use `--tools`. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- `--disallowedTools` is a deny list. A bare name such as `"Edit"` removes the tool from Claude's context. A scoped rule such as `Bash(rm *)` leaves the tool and denies only matching calls. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- In a rule, the space before `*` matters. `Bash(git diff *)` matches `git diff` with or without arguments. `Bash(git diff*)` would also match `git diff-index`. ([headless](https://code.claude.com/docs/en/headless))

### 3.8 Bare mode

By default, print mode loads everything a normal session loads. The `--bare` flag skips the auto-discovery of hooks, skills, custom commands, subagents, plugins, MCP servers, auto memory and CLAUDE.md. (Several of those are taught in modules 4 and 5. For now, read them as "extras found on this machine".) Claude keeps the Bash, file read and file edit tools. The run starts faster and behaves the same on any machine. The docs call `--bare` "the recommended mode for scripted and SDK calls that don't need hooks". Note the last four words. `--bare` skips hooks, so a run that needs a hook (such as the `Stop` hook in section 3.11) is not a bare run. ([headless](https://code.claude.com/docs/en/headless))

**Version note.** The headless page says that before v2.1.286 the bare-mode limits on MCP, system reminders and background tasks held only partly. On an older version, do not assume `--bare` kept those out. Check `claude --version`. The page also says `--bare` "will become the default for `-p` in a future release", so pin your flags rather than rely on the default. (Wording verified on the headless page 2026-12-01.) ([headless](https://code.claude.com/docs/en/headless))

Two consequences:

- With `--bare`, your CLAUDE.md is **not** loaded. If the run needs those instructions, pass them another way, for example with `--append-system-prompt`. ([headless](https://code.claude.com/docs/en/headless))
- `--bare` does not read OAuth credentials or the keychain. You must authenticate with the `ANTHROPIC_API_KEY` environment variable, or with an `apiKeyHelper` in the `--settings` JSON. ([headless](https://code.claude.com/docs/en/headless), [authentication](https://code.claude.com/docs/en/authentication))

And one warning about leaving it off. Without `--bare`, `-p` runs the hooks in `.claude/settings.json` and connects the servers in `.mcp.json`, even in a folder you never trusted. There is no trust dialog and no per-server approval prompt. ([headless](https://code.claude.com/docs/en/headless))

### 3.9 Signing in without a browser

A script cannot click through a login page. There are two routes. ([authentication](https://code.claude.com/docs/en/authentication))

| Route | How | Works with `--bare`? |
|---|---|---|
| API key | Set `ANTHROPIC_API_KEY` to a key from the Claude Console. Pay per use. | Yes |
| Subscription token | Run `claude setup-token` once. It prints a one-year OAuth token (needs a Pro, Max, Ultra, Team or Enterprise plan). Set it as `CLAUDE_CODE_OAUTH_TOKEN`. | No |

In `-p` mode, an `ANTHROPIC_API_KEY` in the environment is always used when present. It takes precedence over `CLAUDE_CODE_OAUTH_TOKEN`. To test the sign-in from a script, `claude auth status` exits 0 if logged in and 1 if not. ([authentication](https://code.claude.com/docs/en/authentication), [CLI reference](https://code.claude.com/docs/en/cli-reference))

### 3.10 Scheduled runs (added 2026-11)

A **scheduled run** is a run that starts at a set time without you. **Cron** is a long-standing way to write a schedule as five fields (minute, hour, day of month, month, day of week). The Claude Code docs use five-field cron expressions in several places. ([scheduled tasks](https://code.claude.com/docs/en/scheduled-tasks.md))

The docs give three ways to schedule Claude Code work. ([scheduled tasks](https://code.claude.com/docs/en/scheduled-tasks.md))

| | Cloud | Desktop | `/loop` |
|---|---|---|---|
| Where it runs | Anthropic-managed cloud | Your machine | Your machine |
| Machine must be on | No | Yes | Yes |
| Needs an open session | No | No | Yes |
| Local files | No (fresh clone) | Yes | Yes |
| Minimum interval | 1 hour | 1 minute when Claude sets it, 1 hour in the forms | 1 minute |

Sources for the table: [scheduled tasks](https://code.claude.com/docs/en/scheduled-tasks.md), [desktop scheduled tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks).

The docs' advice: cloud for work that must run without your machine, Desktop for local files and tools, `/loop` for quick polling inside a session. The same page says that for "cron-driven automation that needs to run unattended", use cloud tasks, Desktop tasks or GitHub Actions. ([scheduled tasks](https://code.claude.com/docs/en/scheduled-tasks.md))

**`/loop` is for watching, not for unattended work.** It is session-scoped. Tasks fire only while Claude Code is running and idle. There is no catch-up: a missed task fires once when Claude becomes idle. Recurring tasks expire 30 days after creation (7 days before v2.1.330) and fire one last time. A run can start late by jitter, up to half the gap to the next run, at most 30 minutes. ([scheduled tasks](https://code.claude.com/docs/en/scheduled-tasks.md))

**Cloud scheduled tasks** (formerly called "routines") are a saved prompt plus one or more repositories and connectors (claude.ai integrations to outside services that a cloud task can use). They run on Anthropic-managed infrastructure. They are a research preview, on Pro, Max, Ultra, Team and Enterprise plans. You create one at claude.ai/code/routines, in the Desktop app, or with `/schedule` in the CLI. ([routines](https://code.claude.com/docs/en/routines.md))

- A task can have a Schedule trigger, an API trigger (an HTTP POST to the task's own endpoint with a bearer token), or a GitHub trigger. A task made with `/schedule` has a schedule trigger. ([routines](https://code.claude.com/docs/en/routines.md))
- Schedule rules: the minimum interval is one hour. A run set exactly on the hour "can start several minutes late", so choose a few minutes past, such as 9:07. A raw five-field cron expression is read in UTC unless it starts with `CRON_TZ=`. ([routines](https://code.claude.com/docs/en/routines.md))
- Each run is a new full session. The prompt must be "self-contained and explicit about what to do and what success looks like". A saved prompt is not live user input, so it "can't act as approval or consent for actions during the run". Runs start in auto mode unless it is unavailable. In a cloud run, repeated classifier blocks make a permission prompt appear in the run's session, and the run waits there until someone answers it. If auto mode is unavailable, the run keeps the permission mode it launched in. To answer a waiting prompt, open the run from the task's detail page. So, unlike `claude -p`, a cloud run can stall on a prompt. ([routines](https://code.claude.com/docs/en/routines.md))
- What a run can reach depends on the selected repositories, the environment's network access and variables, and the connectors. All connected connectors are included by default, so remove those you do not need. ([routines](https://code.claude.com/docs/en/routines.md))
- Claude pushes to a `claude/`-prefixed branch unless the prompt says otherwise. Work done through GitHub or connectors appears as you. ([routines](https://code.claude.com/docs/en/routines.md))

**Desktop scheduled tasks** start a new session on a schedule. Local tasks run only while the Desktop app is open and the computer is awake. After a skipped run, Desktop starts one catch-up run for the most recently missed time within the last seven days. ([desktop scheduled tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks))

**GitHub Actions** can run Claude on a cron `schedule` trigger. With a `prompt` input the action runs in automation mode. For a plain-text prompt, Claude has no shell or GitHub API access until you grant tools with `--allowedTools` in `claude_args` or a `permissions.allow` rule. By default, results appear in the workflow run log. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

**Operating system cron** (or launchd on macOS) running a `claude -p` script is not described in the docs pages opened for this lesson. It is a design of this lesson, not a documented route. Cron jobs do not load your shell profile, so set `ANTHROPIC_API_KEY` inside the script. (This lesson's advice.)

### 3.11 Verifying work done with nobody watching (added 2026-11)

The best-practices page says: "Claude stops when the work looks done." So give it a check that returns pass or fail, such as a test file, a build's exit code, a linter, or a script that diffs output against a fixture. The page lists options from loosest to strictest. ([best practices](https://code.claude.com/docs/en/best-practices))

1. Say so in the prompt.
2. `/goal <condition>`: a separate model checks the conversation after each turn.
3. A `Stop` hook: your script runs whenever Claude tries to end its turn.
4. Review by something that did not write the code, such as `/code-review` or a fresh subagent.

**Five questions before a run goes unattended.** ([best practices](https://code.claude.com/docs/en/best-practices))

1. Does it know what done looks like?
2. Can it check its own work?
3. What is it allowed to touch?
4. What stops it? (`--max-turns`, `--max-budget-usd`, a spend limit)
5. Where does the result go, and who signs off? (A PR, comment or summary, then a person approving the merge or deploy.)

**The `Stop` hook.** A hook is a script that Claude Code runs at a set moment. A `Stop` hook sends Claude back to work if the script exits with code 2, and stderr goes back to Claude as the reason. If it blocks eight stops in a row with no tool call between them, Claude Code overrides the next block and ends the turn. `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` raises the cap. `--bare` skips hooks, and hooks passed with `--settings` do not run under `--bare`. So do not use `--bare` for a run that needs the hook. ([best practices](https://code.claude.com/docs/en/best-practices))

**Evidence.** Ask Claude for the command it ran and its output. "All tests pass" on its own "tells you very little". `/verify` builds and runs the app and looks at the result, and it catches problems that tests and typechecks miss. Skills with `disable-model-invocation: true`, including the bundled `/verify`, do not run as a `/loop` prompt. They reach Claude as plain text. ([best practices](https://code.claude.com/docs/en/best-practices), [scheduled tasks](https://code.claude.com/docs/en/scheduled-tasks.md))

**Deterministic or model-judged.** Hooks, deny rules, tests, CI, `--max-turns`, `--max-budget-usd` and branch protection are enforced by the harness or by people. Prompts, CLAUDE.md, the auto-mode classifier and Claude's own summary are model decisions. `deny` rules hold in every permission mode, including auto and `bypassPermissions`. Trust the first group more. ([best practices](https://code.claude.com/docs/en/best-practices))

**Auto mode when nobody can answer.** Pass `--permission-mode auto`. A classifier block denies that one action and Claude carries on. With no `--permission-prompt-tool` there is no prompt to fall back to. When repeated blocks reach the threshold (3 in a row or 20 total, not configurable), the action does not run and Claude keeps working. The run is not stopped. (This is the `-p` behaviour. A cloud scheduled run differs: see section 3.10, where it can wait on a prompt.) Auto mode "reduces permission prompts but does not guarantee safety". ([permission modes](https://code.claude.com/docs/en/permission-modes), [best practices](https://code.claude.com/docs/en/best-practices))

**This lesson's advice (not from the docs):** write the check as separate code, not as Claude's own words. A verifier script reads the run's JSON, then re-runs the tests or diffs the output on its own, and exits non-zero on a mismatch. Claude's "OK" is a claim, not evidence. Also make every scheduled run leave a record, even a failed one, and alert when the record is missing. A skipped schedule looks the same as "nothing happened".

### Maturity of the deepening sections 3.12 to 3.19 (added 2026-11, deepening)

- `--mcp-config`, `--strict-mcp-config`, `--agents`, the system prompt file flags and `--session-id` are documented flags (**Established**), but many have version gates, so for pinning purposes treat them as **Emerging**. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- `--input-format stream-json` for a hand-written client is **Experimental**. No official page states what a line on stdin must look like. ([issue 44911](https://github.com/anthropics/claude-code/issues/44911))
- `--permission-prompt-tool` is **Emerging**. The return contract is now documented on the errors page (section 3.15), but it changed between versions (an `allow` needed `"updatedInput": {}` from v2.1.86 through v2.1.206), and the CLI reference ships only a placeholder example, no working server. Pin the version and test the tool with a stub run. ([errors](https://code.claude.com/docs/en/errors.md#permission-prompt-tool-returned-an-invalid-result))
- OpenTelemetry metrics and events are **Emerging**. Traces are labelled beta, and span names "may change between releases". ([monitoring](https://code.claude.com/docs/en/monitoring-usage))
- Containers, proxies and least privilege are **Established** engineering practice. The Claude-specific wiring (`ANTHROPIC_BASE_URL`, `--restricted`) is **Emerging**. ([secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- The GitHub trigger for cloud tasks is **Experimental** (research preview). ([routines](https://code.claude.com/docs/en/routines.md))

### 3.12 Streaming input and output, in detail (added 2026-11, deepening)

Section 3.3 gave you `stream-json` in one line. Here is how to use it.

**An event** is one JSON object on one line. **Newline-delimited JSON** means one event per line, so you can read it line by line while the run is still going.

**Stream output flags.** ([headless](https://code.claude.com/docs/en/headless), [CLI reference](https://code.claude.com/docs/en/cli-reference))

- `--output-format stream-json` needs `--verbose`. Every docs example pairs the two. The flag is described as "Enable verbose logging, shows full turn-by-turn output". No page we opened says in one sentence what `--verbose` changes for plain `json` output. Do not guess; test it in the lab.
- `--include-partial-messages` adds partial tokens as they are produced. It requires `--print` and `--output-format stream-json`. Each token event has `type` equal to `stream_event`, and the text is at `event.delta.text` when `event.delta.type` is `text_delta`.
- `--include-hook-events` adds hook events (it needs `stream-json`). `SessionStart` and `Setup` hook events are always included.
- `--forward-subagent-text` (v2.1.211 or later, needs `--print` and `stream-json`) also emits the text and thinking of subagents. A **subagent** is a helper agent that the main agent starts (module 4). Every subagent message carries a `parent_tool_use_id`. Messages from the main conversation carry `null`.

**Reading a stream safely.** ([headless](https://code.claude.com/docs/en/headless))

- Find each final result by `type`, not by position. A message such as a task notification can follow a result and start another turn.
- If your reader is slow, Claude Code waits for queued output to drain before it exits, "capped at 30 seconds".
- `system/init` is normally the first event. `system/api_retry` appears before each retry (section 6).

**What the result message holds.** The Agent SDK TypeScript reference defines it (`SDKResultMessage`), and the headless page links it for the stream `result` message. ([typescript reference](https://code.claude.com/docs/en/agent-sdk/typescript), [headless](https://code.claude.com/docs/en/headless))

| Variant | Fields |
|---|---|
| Success | `type: "result"`, `subtype: "success"`, `session_id`, `duration_ms`, `duration_api_ms`, `is_error`, `num_turns`, `result`, `stop_reason`, `total_cost_usd`, `usage`, `modelUsage`, `permission_denials`, and optionally `structured_output`, `api_error_status`, `terminal_reason` |
| Error | `subtype` is one of `error_max_turns`, `error_during_execution`, `error_max_budget_usd`, `error_max_structured_output_retries`, plus an `errors` list of strings. No `result` and no `structured_output`. |

This closes most of the "keys not confirmed" gap for **stream** output. For the single object that plain `--output-format json` prints, it is still unconfirmed that the keys are the same. Print one and compare.

**Streaming input.** `--input-format` takes `text` (the default) or `stream-json`. The reference example is `claude -p --input-format stream-json --output-format stream-json --verbose`. ([CLI reference](https://code.claude.com/docs/en/cli-reference))

- `--replay-user-messages` sends your input messages back on stdout so you can confirm Claude Code received them. It needs both `stream-json` flags. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- With `--max-turns`, a message still queued when the limit ends a turn "stays queued and starts a new turn with its own limit". ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- **What could not be verified:** the exact line to write on stdin. The CLI pages do not document it. A docs-gap issue in the maintainer repo says the same, and says stdin is expected to be UTF-8 newline-delimited JSON. That issue was closed "not planned" with no example line. ([issue 44911](https://github.com/anthropics/claude-code/issues/44911)) The Agent SDK streaming page shows the user message an SDK app yields: `{"type": "user", "message": {"role": "user", "content": "..."}}` in Python. That page does not say the CLI's stdin takes the same shape. Treat it as a starting guess, capture one real exchange, and pin the version. ([streaming input](https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode))

### 3.13 MCP servers and subagents from the command line (added 2026-11, deepening)

**MCP** (Model Context Protocol) is a standard way to plug extra tools into Claude. Module 5 teaches it. Here you only need the flags. ([CLI reference](https://code.claude.com/docs/en/cli-reference), [headless](https://code.claude.com/docs/en/headless))

- `--mcp-config <file-or-json>` loads MCP servers from JSON files or strings, separated by spaces.
- With `-p`, Claude Code waits for pending servers before the first turn, up to `MCP_TIMEOUT` (30 seconds by default; v2.1.221 or later). A remote server with a cached tool list skips the wait and shows `pending` in `system/init`.
- `--strict-mcp-config` skips servers configured in places such as `.mcp.json`, `~/.claude.json` or a plugin. Only servers passed with `--mcp-config` load. In `--bare` mode, only servers supplied on the command line connect.
- **A silent failure.** A config entry that fails validation (for example a `url` entry with no `type`) is skipped. "The run continues and exits cleanly". With stderr redirected or captured by CI, no warning is printed. Only `mcp_server_errors` in `system/init` reports it.

**What `system/init` lets a CI script check.** ([headless](https://code.claude.com/docs/en/headless))

| Key | Meaning |
|---|---|
| `plugins` | Loaded plugins, each with `name` and `path`. |
| `plugin_errors` | Each has `plugin`, `type`, `message`. Key omitted when none. |
| `mcp_servers` | Each has `name` and `status`. |
| `mcp_server_errors` | Entries skipped by validation: `name`, `type`, `message`. `type` examples: `unknown_type`, `url_missing_type`, `invalid_config`, `reserved_name`. Key omitted when none, "so a CI gate can fail on a non-empty array". |
| `capabilities` | May be present. Use it to feature-detect instead of comparing version strings. |

**`--agents`** defines custom subagents as JSON. With `--print` the value can also be a path to a JSON file (v2.1.281 or later). Claude Code validates it at startup and exits on an invalid value (v2.1.242 or later). ([CLI reference](https://code.claude.com/docs/en/cli-reference), [errors](https://code.claude.com/docs/en/errors.md))

**The shape of the JSON.** ([sub-agents](https://code.claude.com/docs/en/sub-agents.md#choose-the-subagent-scope))

- Each top-level key is the agent's name. Its value is the definition. A name cannot start with `-`.
- `prompt` is the agent's system prompt. It may be empty; an empty prompt needs v2.1.281 or later.
- The other supported fields are: `description`, `tools`, `disallowedTools`, `model`, `permissionMode`, `mcpServers`, `hooks`, `maxTurns`, `autoCompactWindow`, `skills`, `initialPrompt`, `memory`, `effort`, `background`, `omitClaudeMd` and `isolation`.
- `name` is not a JSON field (the key is the name). `color` and `experimental` are ignored rather than rejected.
- The page marks no field as required for `--agents` JSON. This is from the fetch tool's summary. One-line meanings for each field were **not read**, so look each up on the sub-agents page before you use it.

A fuller example, from the sub-agents page:

```bash
claude --agents '{"code-reviewer": {"description": "Expert code reviewer. Use proactively after code changes.", "prompt": "You are a senior code reviewer. Focus on code quality, security, and best practices.", "tools": ["Read", "Grep", "Glob", "Bash"], "model": "sonnet"}}'
```

Copied from the docs. Label: **learning prototype**. Source: [sub-agents](https://code.claude.com/docs/en/sub-agents.md#choose-the-subagent-scope)

Not run by the content team — you will run and verify it in the lab.

The file form for a script is `claude -p --agents ./agents.json "Review my changes"` (v2.1.281 or later, with `-p` only).

**How validation fails, and how to skip it.** ([errors](https://code.claude.com/docs/en/errors.md#invalid-agents-configuration))

- A bad value prints `Error: Invalid --agents configuration:` and then what failed. `claude` exits with code 1.
- Checks run in order and stop at the first failure: (1) invalid JSON (the value starts with `{` but does not parse, or the file does not parse); (2) a schema mismatch, one line per problem; (3) an invalid name (`<name>: agent names must not start with '-'`). More than 20 problem lines print the first 20, then `…and N more`.
- Two file-form errors: `Error: --agents takes a JSON object, or a file path only with --print (-p)` (you gave a path in an interactive session) and `Error: --agents file not found: <path>`. The second can also mean your shell mangled inline JSON. Quote inline JSON in single quotes.
- **When validation is skipped or relaxed.** With `--safe-mode` or the `CLAUDE_CODE_SAFE_MODE` environment variable, `--agents` is ignored entirely, so it is not validated and its agents do not load. With `--resume` or `--continue`, inline JSON is not checked and the session starts, but a value read from a file is checked on every launch.
- Before v2.1.242 the session started even with an invalid value. On an old version, a broken `--agents` fails silently.

**Why it matters for scripts.** A broken `--agents` value stops the run at startup with exit code 1, so it is a loud failure. The quiet cases are the skip routes: a script that sets `CLAUDE_CODE_SAFE_MODE`, or one that resumes a session with inline JSON, runs without your agents or without any check. If your job relies on a subagent, confirm it loaded, in a way you have tested, rather than assuming. (This last advice is this lesson's, not the docs'. The pages read do not say that `system/init` lists subagents.)

### 3.14 System prompt files and session IDs (added 2026-11, deepening)

**Five system prompt flags** work in interactive and non-interactive modes. ([CLI reference](https://code.claude.com/docs/en/cli-reference))

| Flag | Effect |
|---|---|
| `--system-prompt` | Replaces the whole default prompt. |
| `--system-prompt-file` | Replaces it with the contents of a file. |
| `--append-system-prompt` | Appends text to the default prompt. |
| `--append-system-prompt-file` | Appends the contents of a file. |
| `--system-prompt-snapshot` (`off` or `on`) | Controls whether a conversation keeps its first-request prompt. |

- To replace and still append, pass a replace flag together with an append flag. From v2.1.283 a flag and its own file form can be combined. File contents come first, then a blank line, then the inline text.
- **Replacing has a cost.** It drops "tool guidance and safety instructions", so you "take responsibility for whatever your task still needs". The docs recommend an append flag when Claude should stay a coding assistant, and a replace flag for a non-coding agent in a pipeline no human watches. `--system-prompt` and `--system-prompt-file` also remove the git status snapshot. ([CLI reference](https://code.claude.com/docs/en/cli-reference), [headless](https://code.claude.com/docs/en/headless))
- A line holding only `__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__` in replacement text splits static (cached) text from per-run text (v2.1.275 or later). `--exclude-dynamic-system-prompt-sections` moves per-user context into the first user message, for better prompt-cache reuse in scripted multi-user work. It is ignored when `--system-prompt` or `--system-prompt-file` is set. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- **The prompt is recorded once.** It is built on a conversation's first request. Later `--resume` or `--continue` launches reuse it until compaction, even if you pass different flags. `--system-prompt-snapshot off` rebuilds it every request. In bare mode, recording stays off unless you pass `--system-prompt-snapshot on`. So a changed prompt file can seem to have no effect on a resumed run. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
  - **Version note 1.** The CLI reference says: "Before v2.1.265, passing any of the system prompt flags also turned recording off unless you passed `--system-prompt-snapshot on`." So on a version older than 2.1.265, a changed flag on `--resume` does take effect, and the "recorded once" behaviour above does not hold. Check `claude --version` first.
  - **Version note 2.** The same page says: "Before v2.1.268, sessions that don't fetch feature flags, including sessions on Amazon Bedrock, Google Cloud's Agent Platform, and Microsoft Foundry, rebuilt the prompt on every request and `--system-prompt-snapshot` had no effect." ([CLI reference](https://code.claude.com/docs/en/cli-reference))

**Session flags.** ([CLI reference](https://code.claude.com/docs/en/cli-reference), [headless](https://code.claude.com/docs/en/headless))

- `--session-id <uuid>` uses a specific session ID. It must be a valid UUID. You can generate it yourself and log it, so a failed run can be found and resumed without parsing output. (Logging it up front is this lesson's advice.)
- `--fork-session` creates a new session ID when resuming (with `--resume` or `--continue`).
- `--resume` also accepts the absolute path of a session `.jsonl` transcript.
- `--continue` skips sessions created with `claude -p` or the SDK, but `claude -p --continue` includes them.
- Whether one session ID can be shared by two jobs at once is not addressed by the pages opened. Avoid it. (This lesson's advice.)

### 3.15 Answering permission requests with `--permission-prompt-tool` (added 2026-11, deepening)

Section 3.7 showed that unapproved calls are denied. There is a third option: hand each request to a program. A **permission host** is a program that answers permission requests for a run. In the CLI you build one as an MCP tool.

- `--permission-prompt-tool` "Specify an MCP tool to handle permission prompts in non-interactive mode". Pass the full name, `mcp__<server>__<tool>`, of a tool on an MCP server that the run loads, for example through `--mcp-config`. Claude Code waits for that server to connect, up to `MCP_TIMEOUT`. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- The tool cannot approve an MCP tool marked as needing user interaction. An `allow` result for one becomes a deny (v2.1.199 or later). ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- **A missing tool fails fast.** If the named tool is not found, the run exits with code 1 on the first tool call, with `Error: MCP tool mcp__permissions__approve (passed via --permission-prompt-tool) not found. Available MCP tools: none`. To debug: run `claude mcp list` in the same directory to see if the server connected, check the name matches `mcp__<server>__<tool>`, and raise `MCP_TIMEOUT` if the server needs over 30 seconds. ([errors](https://code.claude.com/docs/en/errors.md))
- **It waits, by default.** With a permission host (a `canUseTool` callback or this flag), and without `--permission-prompts none` or the `permissions.denyInsteadOfPrompting` setting, "your run waits for that host to answer each permission request". So a slow host stalls the run. ([headless](https://code.claude.com/docs/en/headless)) The SDK page adds that `canUseTool` "can stay pending indefinitely", and suggests a `PreToolUse` hook that returns `defer` if a person may take longer than your process can stay running. ([user input](https://code.claude.com/docs/en/agent-sdk/user-input))
- **Order of decisions.** Deny rules, the permission mode and allow rules can allow or deny a call before the host is asked. In `dontAsk` mode the host is not called. ([user input](https://code.claude.com/docs/en/agent-sdk/user-input))
- **`--permission-prompts none`.** Rules, `PermissionRequest` hooks and the mode still decide first. Only unresolved requests are denied. The flag also removes tools that need a person (such as `AskUserQuestion`) and cancels unanswered MCP elicitation requests. It lasts one run. Set `permissions.denyInsteadOfPrompting` to `true` in user or managed settings to cover later runs. ([headless](https://code.claude.com/docs/en/headless))
- **What the tool must return (the contract).** The errors page documents it under "Permission prompt tool returned an invalid result". ([errors](https://code.claude.com/docs/en/errors.md#permission-prompt-tool-returned-an-invalid-result))
  - **The shape.** Return **one text block** whose text is JSON: `{"behavior": "allow"}` to allow, or `{"behavior": "deny", "message": "<reason>"}` to deny. To change the input before the call runs, add `updatedInput` to the `allow` object. Claude sees the deny message.
  - **The error you get when the shape is wrong.** `Permission prompt tool returned an invalid result. Expected a single text block param with type="text" and a string text value.` The waiting tool call does **not** run, even if your answer said allow. So a malformed answer is a deny.
  - **A version trap.** From v2.1.86 through v2.1.206, an `allow` needed `"updatedInput": {}` to keep the input as it was. (Before v2.1.207, the SDK `canUseTool` callback also rejected an allow with no `updatedInput`.) If you must support those versions, send `{"behavior": "allow", "updatedInput": {}}`. ([user input](https://code.claude.com/docs/en/agent-sdk/user-input))
  - **Return no `structuredContent`.** An MCP library may add it on its own. Turn that off: `structured_output=False` for `FastMCP` or `MCPServer` from `mcp.server`; `output_schema=None` and a plain string return for `FastMCP` from the `fastmcp` package; no `outputSchema` in the MCP TypeScript SDK.
  - **A size caveat.** If the error appears only with inputs of about 40 KB or more, do not copy the input into `updatedInput` or into a deny's `message`. To change an input that large, raise the prompt tool's output limit. The page links a section for that (`mcp.md#raise-the-limit-for-a-specific-tool`), which this lesson did **not** open.
  - **Not stated:** the names of the arguments Claude Code passes to your tool. The pages read do not list them. The example in section 5, Part 7 guesses and tells you to check (lab step 23c).

### 3.16 Prompt injection, least privilege and egress in unattended runs (added 2026-11, deepening)

**Prompt injection** means instructions hidden in content the agent reads. Docs: "Agents can take unintended actions due to prompt injection (instructions embedded in content they process) or model error." With no person watching, nobody can refuse. ([secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Defence in depth** means several layers, so one failure is not fatal. Example from the docs: if an agent reads a malicious file that tells it to send customer data to an outside server, "network controls can block that request entirely". ([secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Rules from the security page.** Review suggested commands before approval. "Avoid piping untrusted content directly to Claude." Verify changes to critical files. Use virtual machines to run scripts and make tool calls, especially with external web services. "No system is completely immune to all attacks." For more isolation, run the whole Claude Code process inside the sandbox runtime or a dev container. ([security](https://code.claude.com/docs/en/security))

**Keep repository content out of the run.** A `-p` session shows no trust dialog and no per-server approval prompt, and a repository's hooks and `.mcp.json` run. `--bare` and `--strict-mcp-config` are the documented ways to keep repository-supplied content out. ([security](https://code.claude.com/docs/en/security), [headless](https://code.claude.com/docs/en/headless))

**Least privilege** means giving a job only what it needs. The secure-deployment page lists:

| Area | Rule |
|---|---|
| Filesystem | "Mount only needed directories, prefer read-only" |
| Network | "Restrict to specific endpoints via proxy" |
| Credentials | "Inject via proxy rather than exposing directly" |
| System capabilities | "Drop Linux capabilities in containers" |

([secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

- **A hardened container.** The page's sample (section 5, Part 8) uses `--cap-drop ALL`, `--security-opt no-new-privileges`, `--read-only`, size-limited `--tmpfs` mounts, `--network none`, `--memory 2g`, `--cpus 2`, `--pids-limit 600`, `--user 1000:1000`, code mounted `:ro` and a proxy socket mounted in. It warns against mounting `~/.ssh`, `~/.aws` or `~/.config`. Even a read-only code mount can expose `.env`, `~/.git-credentials`, `~/.aws/credentials`, `.npmrc` and `*.pem` files. ([secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **Egress control.** **Egress** is traffic leaving your environment. Run a **proxy** (a middleman server) outside the agent boundary. It enforces a domain allowlist, injects credentials and logs traffic. Two routes: `ANTHROPIC_BASE_URL` (model requests only, plaintext to your proxy) and `HTTP_PROXY` / `HTTPS_PROXY` (all HTTP traffic; HTTPS is an opaque tunnel with no TLS interception). Caveats from the page: inside the allowlist the agent can send data to any allowed domain; the sandbox runtime does no TLS inspection, so domain fronting may reach hosts outside the allowlist; some programs ignore proxy variables (Node.js `fetch()` unless `NODE_USE_ENV_PROXY=1` on Node 24 or later). ([secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **Sandbox runtime.** `anthropics/sandbox-runtime` enforces filesystem and network limits at OS level (`bubblewrap` on Linux, `sandbox-exec` on macOS, with a built-in proxy for allowed domains). The page says it "raises the bar significantly with minimal setup" for many single-developer and CI cases, with the caveat of a shared host kernel. ([secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **`--restricted`** (v2.1.248 or later). The flag table calls it "Restricted mode for evaluation harnesses: removes WebFetch and built-in tools that run commands or code." **Safety caveat, word for word from the same row: "Hooks, plugins, and MCP servers you pass with flags can still run commands."** So `--restricted` does **not** remove all command execution. Anything you hand it through `--settings`, `--mcp-config` or plugin flags can still run commands, so review those inputs as carefully as the prompt. A removed tool comes back only if you name it individually in `--tools`. The flag also confines the built-in file tools to the working directories and some of Claude Code's own files, loads only managed settings and `--settings`, and refuses `bypassPermissions` and **new cloud sessions** (the row links `errors.md#cloud-sessions-cannot-be-created-from-a-restricted-session`, which was not opened). Related flags: `--disallowedTools "mcp__*"` removes every MCP tool, and `--tools ""` disables all built-in tools (MCP tools are unaffected). ([CLI reference](https://code.claude.com/docs/en/cli-reference))

**Credentials for unattended jobs.** ([authentication](https://code.claude.com/docs/en/authentication), [CLI reference](https://code.claude.com/docs/en/cli-reference))

- A `claude setup-token` token "can only make model requests, so it can't establish Remote Control sessions or fetch claude.ai connectors. MCP servers you configure locally still work." Bare mode does not read it.
- It lasts one year. `claude auth status --text` shows a `Sign-in ends:` line (v2.1.318 or later). When the later date is under 10 days away, a `claude -p` run with text output prints `Warning: this sign-in` on stderr. `claude auth status` JSON has `authMethod` (`none`, `claude.ai`, `oauth_token`, `api_key`, `api_key_helper`, `third_party`). "Renewing early matters most for sessions that run unattended."
- Credentials live in the macOS Keychain. If the Keychain rejects a write (for example it is locked in an SSH session), Claude Code writes `~/.claude/.credentials.json` with mode `0600`, as on Linux. `CLAUDE_CONFIG_DIR` moves that file.
- Precedence, high to low: cloud provider variables, `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_API_KEY`, `apiKeyHelper`, `CLAUDE_CODE_OAUTH_TOKEN`, profiles, then `/login` subscription OAuth.

**Cloud scheduled tasks.** GitHub credentials "never enter the session VM". The VM holds a short-lived credential for that session, and GitHub traffic goes through an Anthropic proxy. The proxy rejects branch deletions and non-branch pushes. Branch protection and rulesets apply, but a rule that the connected access can bypass does not block a push. Network access is limited by default and can be disabled or limited to domains. ([security](https://code.claude.com/docs/en/security))

**This lesson's advice (not from the docs):** ask three questions of any unattended job. Can it read private data? Can it see untrusted text? Can it send data out? Remove at least one. Prefer removing the third (no network, or a domain allowlist), because the docs show it as enforced outside the model. Use one API key per job type from a Console workspace with its own spend limit, a repository-scoped GitHub token with only the permissions the task needs, and a read-only mount unless the job must edit. Rotate before the one-year token life ends. (The "three questions" framing comes from an article that the secure-deployment page links under further reading. That article was not opened.)

### 3.17 Watching a fleet: OpenTelemetry, cost and alerts (added 2026-11, deepening)

**OpenTelemetry (OTel)** is a standard for sending metrics, logs and traces from programs to a monitoring system. A **metric** is a number over time. A **log event** is one record of something that happened. A **trace** shows the steps of one request. A **collector** is a server that receives OTel data. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

**Switch it on.** `CLAUDE_CODE_ENABLE_TELEMETRY=1` is "required". Then choose exporters. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

- `OTEL_METRICS_EXPORTER`: `otlp`, `prometheus`, `console` or `none`. `OTEL_LOGS_EXPORTER`: `otlp`, `console` or `none`.
- `OTEL_EXPORTER_OTLP_PROTOCOL` (`grpc`, or `http/protobuf` as the default for an http(s) endpoint), `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS`.
- Defaults: metrics every 60000 ms (`OTEL_METRIC_EXPORT_INTERVAL`), logs every 5000 ms (`OTEL_LOGS_EXPORT_INTERVAL`). Check your setup with the metric `claude_code.session.count`.

**What you get.** ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

| Kind | Names |
|---|---|
| Metrics | `claude_code.session.count`, `claude_code.lines_of_code.count`, `claude_code.pull_request.count`, `claude_code.commit.count`, `claude_code.cost.usage` (USD, "incremented after each API request"), `claude_code.token.usage` (`type`: `input`, `output`, `cacheRead`, `cacheCreation`), `claude_code.code_edit_tool.decision`, `claude_code.active_time.total` |
| Events (need `OTEL_LOGS_EXPORTER`) | `claude_code.user_prompt`, `claude_code.assistant_response`, `claude_code.tool_result` (`tool_name`, `success`, `duration_ms`), `claude_code.api_request` (`model`, `cost_usd`, `duration_ms`, token counts, `request_id`), `claude_code.api_error` (`error`, `status_code`, `attempt`, `request_id`), `claude_code.api_refusal`, `claude_code.tool_decision` (`decision`, `source`) |

Every event carries `prompt.id` and `event.sequence` (counted per process, not per session). The rest of the events list was beyond what the brief read.

**Cardinality.** **Cardinality** is the number of distinct label values a metric carries. High cardinality costs storage. Switches: `OTEL_METRICS_INCLUDE_SESSION_ID` (default true), `OTEL_METRICS_INCLUDE_VERSION` (false), `OTEL_METRICS_INCLUDE_ACCOUNT_UUID` (true), `OTEL_METRICS_INCLUDE_ENTRYPOINT` (false), `OTEL_METRICS_INCLUDE_RESOURCE_ATTRIBUTES` (true), `OTEL_METRICS_INCLUDE_REPOSITORY` (false, v2.1.269 or later). "Lower cardinality generally means better performance and lower storage costs but less granular data". ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

**Traces.** Beta and off by default. Set `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1` and `OTEL_TRACES_EXPORTER`. Spans include `claude_code.interaction`, `claude_code.llm_request`, `claude_code.tool` (with children `claude_code.tool.blocked_on_user` and `claude_code.tool.execution`) and `claude_code.hook`. The `claude_code.hook` span needs detailed beta tracing (`ENABLE_BETA_TRACING_DETAILED=1` and `BETA_TRACING_ENDPOINT`), which also changes where logs and traces go; with only the three variables above you will not see hook spans. Agent SDK and `claude -p` runs read `TRACEPARENT` and `TRACESTATE` from the environment, so a run can join the caller's trace. Interactive sessions ignore them. ([monitoring](https://code.claude.com/docs/en/monitoring-usage), [observability](https://code.claude.com/docs/en/agent-sdk/observability))

**Short runs.** ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

- The CLI batches telemetry. On a clean exit it tries to flush, within a short timeout. If the process is killed, buffered data is lost. A SIGTERM kill (section 6) can therefore lose telemetry.
- For short tasks the docs example sets the three export intervals (`OTEL_METRIC_EXPORT_INTERVAL`, `OTEL_LOGS_EXPORT_INTERVAL`, `OTEL_TRACES_EXPORT_INTERVAL`) to `1000`.
- Export failures are silent by default. `CLAUDE_CODE_OTEL_DIAG_STDERR=1` (v2.1.179 or later) shows them.
- For the SDK, do not use the `console` exporter, because stdout is the message channel.
- Tag a fleet with `OTEL_SERVICE_NAME` (default `claude-code`) and `OTEL_RESOURCE_ATTRIBUTES` (for example `service.version=1.4.0,deployment.environment=production`). Percent-encode values, because commas, spaces and equals signs are reserved.
- Content is off by default. The opt-in flags are `OTEL_LOG_USER_PROMPTS=1`, `OTEL_LOG_TOOL_DETAILS=1`, `OTEL_LOG_TOOL_CONTENT=1` and `OTEL_LOG_RAW_API_BODIES`. Turn them on only with care, because they put prompts and tool data into your monitoring system.

**Where each cost number comes from.** ([costs](https://code.claude.com/docs/en/costs.md), [cost tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

| Need | Source |
|---|---|
| One run | `total_cost_usd` on the result (a client-side estimate) |
| Whole fleet, near real time | the `claude_code.cost.usage` metric |
| Billing truth | the Console Cost page and workspace spend limits, the Claude Code Analytics API (needs an Admin API key), or your cloud bill on Bedrock, Vertex or Foundry |

The costs page says OTel "is the only option that streams per-user token and cost metrics into your own observability stack in near real time". The docs give no alerting recipe. **This lesson's advice:** compare each run's `total_cost_usd` and `num_turns` with a rolling baseline and alert on a run above a multiple of the median (the multiple is your choice). Alert on any `is_error: true`, any subtype other than `success`, and on a missing run (the heartbeat from section 3.11). OTel gives similar signals fleet-wide through `claude_code.cost.usage` and `claude_code.api_error`.

### 3.18 Many jobs at once: rate limits, retries and hosting (added 2026-11, deepening)

- **Rate limits are shared.** Console rate limits "apply at the organization level, not per individual user". Claude Code traffic in the auto-created "Claude Code" workspace counts toward the organization's limits. You can set a lower rate limit on that workspace to protect other production workloads. The costs page gives per-user planning numbers by team size, for example 1 to 5 users at 200k to 300k tokens per minute (TPM) and 5 to 7 requests per minute (RPM), and 100 to 500 users at 15k to 20k TPM and 0.37 to 0.47 RPM. ([costs](https://code.claude.com/docs/en/costs.md))
- **Built-in retries.** Claude Code retries transient failures up to 10 times with exponential backoff. In a stream each retry is announced by `system/api_retry` with `attempt`, `max_retries`, `retry_delay_ms`, `error_status` and `error`. The full `error` list: `authentication_failed`, `oauth_org_not_allowed`, `account_on_hold`, `billing_error`, `rate_limit`, `overloaded`, `invalid_request`, `model_not_found`, `server_error`, `max_output_tokens`, `cloud_credential_error`, `unknown`. Subscription users see messages such as `You've hit your session limit` or `You've hit your weekly limit`, shared across models. ([errors](https://code.claude.com/docs/en/errors.md), [headless](https://code.claude.com/docs/en/headless))
- **One process per session.** In the SDK hosting guide, one agent session maps to one `claude` subprocess. "1 GiB RAM, 5 GiB disk, and 1 CPU per agent is a reasonable starting point". The formula is agents per host = (host RAM minus overhead) divided by the per-session RAM ceiling, measured by recording peak memory use (RSS). Token cost "typically dominates container infrastructure cost by an order of magnitude or more". ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
- **Known limits from that page.** No top-level session timeout (use `max_turns`), memory growth over long sessions (cap length or recycle), "Large parallel-subagent fanouts can hit rate limits" (use smaller batches), and no per-subagent wall-clock deadline. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
- **Not found in the docs:** a recommended cap on parallel `claude -p` jobs, and any alert thresholds. **This lesson's advice:** cap parallel jobs with a worker pool (for example 4), sized from your organization's TPM and RPM and not from CPU. Add random delay before starting a batch. Treat `rate_limit` or `overloaded` retries as a signal to lower the cap. Run at most one job per working directory.

### 3.19 The GitHub trigger for cloud tasks (added 2026-11, deepening)

Section 3.10 covered schedule and API triggers. The third is a **GitHub trigger**. It starts a new session when a matching event happens on a connected repository. "Claude Code doesn't reuse sessions across events, so two PR updates produce two independent sessions." ([routines](https://code.claude.com/docs/en/routines.md))

- **Events.** Pull request (opened, closed, assigned, labeled, synchronized or otherwise updated), Release (created, published, edited, deleted), Issue (opened, edited, closed, reopened, labeled, assigned or otherwise updated). You pick one action such as `pull_request.opened`, or all actions in a category.
- **Setup.** The Claude GitHub App must be installed on the repository. `/web-setup` grants clone access but "does not install the Claude GitHub App and does not enable webhook delivery". From the CLI, install the app first, then ask for the trigger, for example `/schedule add a GitHub trigger to my nightly review for pull requests opened in acme/webapp` (v2.1.225 or later).
- **Filters.** All conditions must match. Fields: Author, Title, Body, Base branch, Head branch, Labels, Is draft, Is merged. Operators: equals, contains, starts with, is one of, is not one of, matches regex. Regex tests the whole field value. To match titles containing `hotfix`, write `.*hotfix.*`. For a plain substring use `contains`.
- **Caps.** "GitHub webhook events are subject to per-task and per-account hourly caps. Events beyond the limit are dropped until the window resets." The numbers were **not found** in the text read.
- **Risk.** Titles and bodies of PRs, issues and releases are written by other people. The pages opened do not say how Claude treats them, so treat them as untrusted input (section 3.16). The API trigger's `text` field is wrapped in a block labelled untrusted data. **This lesson's advice:** use the trigger only on repositories you trust, and add a filter (for example Is draft false, and a label such as `claude-review`) so strangers' pull requests cannot start paid sessions.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant S as Your script
    participant C as claude -p (one process)
    participant M as Model
    participant T as Built-in tools

    S->>C: start: prompt, flags, optional stdin
    Note over C: bad flag or bad schema: error on stderr, run never starts
    loop one turn per pass, until done or a limit is hit
        C->>M: context + tools (plus StructuredOutput if a schema is set)
        M-->>C: tool calls, or the final answer
        Note over C: permission check: allow rule or mode approves, else denied
        C->>T: run the approved tool calls
        T-->>C: results
    end
    C-->>S: stdout: one JSON result
    C-->>S: exit code: 0 or non-zero
    Note over S: check 1 exit code, check 2 is_error and subtype, check 3 structured_output
```

### Step by step

1. **Your script starts the process.** It passes the prompt after `-p`, plus flags. It can also pipe text into stdin, for example `cat build-error.txt | claude -p '...'`. Piped stdin is capped at 10MB. Over the cap, Claude Code exits with a clear error and a non-zero status. ([headless](https://code.claude.com/docs/en/headless))
2. **Claude Code checks the flags.** An invalid flag is reported on stderr before the run starts. An invalid schema stops the run with `Error: --json-schema is not a valid JSON Schema`. ([headless](https://code.claude.com/docs/en/headless))
3. **Claude Code loads its setup.** Without `--bare`, that includes hooks, MCP servers and CLAUDE.md found on the machine. With `--bare`, it skips them. ([headless](https://code.claude.com/docs/en/headless))
4. **The agent loop runs.** It is the same loop you studied in 3.2. If you set a schema, one extra tool named `StructuredOutput` is added. ([headless](https://code.claude.com/docs/en/headless), [structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs))
5. **Each tool call passes a permission check.** No prompt can be shown. A call that needs approval is denied unless a rule or mode approves it. ([permission modes](https://code.claude.com/docs/en/permission-modes))
6. **The limits are checked as the loop runs.** Reaching `--max-turns` ends the run with `error_max_turns`. Reaching `--max-budget-usd` ends it with `error_max_budget_usd`. ([agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
7. **The agent returns its answer.** With a schema, it calls `StructuredOutput`. The data is validated, and the agent is re-prompted on a mismatch. Too many mismatches end the run with `error_max_structured_output_retries`. ([structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs), [agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
8. **Claude Code prints one JSON result on stdout.** It holds `result`, `session_id`, `total_cost_usd` and, when validation passed, `structured_output`. ([headless](https://code.claude.com/docs/en/headless))
9. **The process exits.** Code 0 on success, non-zero when the run fails. ([headless](https://code.claude.com/docs/en/headless))
10. **Your script makes three checks**, in this order: the exit code, then `is_error` and `subtype`, then that `structured_output` is present. The order and the "three checks" framing are this lesson's advice. The individual checks come from the docs. ([headless](https://code.claude.com/docs/en/headless), [structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs))

### Why three checks and not one

| Check | A failure it catches that the others can miss |
|---|---|
| Exit code is 0 | A bad flag: nothing useful is on stdout at all. |
| `is_error` is not `true` | A `success` subtype whose final request ended in an API error or a refusal. |
| `structured_output` is present | A run that ended without valid data, for example because Claude declined. |

Sources: [headless](https://code.claude.com/docs/en/headless), [structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs).

**Not verified.** The docs say only "non-zero" for a failed run. The docs we checked give no list of exit codes per failure type (turn limit, budget, authentication, refusal). The codes stated are: 143 for a run ended by SIGTERM (sections 3.1 and 6); 1 for a run whose `--permission-prompt-tool` names a missing tool (section 3.15); 1 for an invalid `--agents` value (section 3.13); and 0 or 1 from `claude auth status`. ([headless](https://code.claude.com/docs/en/headless), [errors](https://code.claude.com/docs/en/errors.md), [errors, invalid --agents](https://code.claude.com/docs/en/errors.md#invalid-agents-configuration), [CLI reference](https://code.claude.com/docs/en/cli-reference)) Do not write code that depends on any other specific number.

### Scheduled and verified run: flow (added 2026-11)

```mermaid
sequenceDiagram
    participant K as Scheduler (cloud, Desktop, GitHub cron or OS cron)
    participant R as Scripted run (claude -p or a cloud session)
    participant O as Output (report, JSON, branch)
    participant V as Verifier (separate code)
    participant P as Person

    K->>R: fire at the set time (may start late)
    R->>R: work, with limits and a pre-set allow list
    R-->>O: write result and a heartbeat record (a timestamped line written on every run), even on failure
    V->>O: read the record (alert if it is missing)
    V->>V: re-run the tests or diff the output itself
    V-->>P: pass or fail, plus evidence
    P->>O: approve the merge or deploy
```

1. **The scheduler fires.** It may start late: cloud runs on the hour can start several minutes late, and `/loop` adds jitter. A sleeping machine can skip a local run. ([routines](https://code.claude.com/docs/en/routines.md), [scheduled tasks](https://code.claude.com/docs/en/scheduled-tasks.md), [desktop scheduled tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks))
2. **A new session starts.** Cloud and Desktop runs are each a new session. The prompt is the only instruction, so it must say what success looks like. ([routines](https://code.claude.com/docs/en/routines.md))
3. **The run works inside its limits.** The permission mode, the allow list and `--max-turns` / `--max-budget-usd` were all set in advance, as in steps 5 and 6 above.
4. **The run leaves a record.** A report, JSON file or git branch, plus a heartbeat on every run. (This lesson's advice.)
5. **The verifier checks.** It reads the record, then independently re-runs the tests or diffs the output. (This lesson's advice.)
6. **A person signs off.** The result goes to a PR, comment or summary. A person approves the merge or deploy. ([best practices](https://code.claude.com/docs/en/best-practices))

**Checking a cloud run afterwards.** Open the task's History list and click a run to see it as a full session. A row says Succeeded, Failed (the row ends with "Error") or Cancelled. These "say how the session ended, not whether Claude completed the work your prompt describes, so open the run and read its transcript". Blocked network requests and unfinished work show in the transcript, not on the row. In v2.1.227 or later you can ask `/schedule why did my nightly review do nothing this morning?` and Claude reads the run's log. ([routines](https://code.claude.com/docs/en/routines.md))

**Why runs get skipped.** Desktop History shows skipped runs with a reason: computer asleep, previous run still in progress, or other tasks running. ([desktop scheduled tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks)) A cloud task whose GitHub connection is missing or expired skips runs for up to 72 hours, then turns off until you reconnect. ([routines](https://code.claude.com/docs/en/routines.md)) GitHub disables a schedule in a public repository after 60 days without repository activity. ([GitHub Actions](https://code.claude.com/docs/en/github-actions)) A run can also look quiet because it is stalled on a permission prompt: a cloud run waits in its session until someone answers. ([routines](https://code.claude.com/docs/en/routines.md))

### Inside a hardened, observed run: flow (added 2026-11, deepening)

```mermaid
flowchart TD
    A[Job starts in a container: read-only code, no direct network] --> B[claude -p --bare --strict-mcp-config ...]
    B --> C[system/init event: check mcp_server_errors and plugin_errors]
    C -->|non-empty| X[Fail the job]
    C -->|empty| D[Agent loop]
    D --> E{Tool call needs approval?}
    E -->|rule or mode decides| F[Allow or deny]
    E -->|unresolved| G{Permission host set?}
    G -->|--permission-prompts none| H[Denied, listed in permission_denials]
    G -->|host set, no flag| I[Run waits for the host]
    D --> J[Model request goes through proxy: domain allowlist, credentials injected, logged]
    D --> K[system/api_retry events on transient errors]
    D --> L[result message, then exit and telemetry flush]
    L --> M[Verifier and heartbeat, cost compared to baseline]
```

1. **The container limits what exists.** Code is mounted read-only, capabilities are dropped, and network goes only through a proxy. ([secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
2. **Only named servers load.** `--bare` and `--strict-mcp-config` keep repository files out. ([headless](https://code.claude.com/docs/en/headless))
3. **The init event is a gate.** The script reads `system/init` and fails on a non-empty `mcp_server_errors` or `plugin_errors`. ([headless](https://code.claude.com/docs/en/headless))
4. **Each approval is decided in order.** Rules and mode first. Then the host if there is one. `--permission-prompts none` turns an unresolved request into a denial. ([headless](https://code.claude.com/docs/en/headless), [user input](https://code.claude.com/docs/en/agent-sdk/user-input))
5. **Retries are visible.** Each retry is announced before it happens. ([headless](https://code.claude.com/docs/en/headless))
6. **The run ends cleanly.** Telemetry is flushed on a clean exit and lost if the process is killed. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
7. **Checks and numbers.** Your verifier reads the result. Cost and turns are compared with a baseline. (This lesson's advice.)

---

## 5. Small working example

The task is the one the docs use: list the function names in a file called `auth.py`. It only reads. It edits nothing.

### Part 1 — one command (learning prototype)

```bash
claude -p "Extract function names from auth.py" \
  --output-format json \
  --json-schema '{"type":"object","properties":{"functions":{"type":"array","items":{"type":"string"}}},"required":["functions"]}' \
  --allowedTools "Read" \
  --max-turns 10 \
  --max-budget-usd 0.50 \
  | jq '.structured_output'
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs. What we added: `--allowedTools "Read"`, `--max-turns 10` and `--max-budget-usd 0.50`. The docs sample has none of the three. Source: [headless](https://code.claude.com/docs/en/headless)

**What each important part does**

- `claude -p "..."` starts print mode with the prompt. ([headless](https://code.claude.com/docs/en/headless))
- The `\` at the end of a line means "the command continues on the next line".
- `--output-format json` makes the output one JSON object instead of plain text. ([headless](https://code.claude.com/docs/en/headless))
- `--json-schema '...'` is a schema from topic 1.3: an object with one required property, `functions`, which is an array of strings. The single quotes keep the shell from changing the JSON inside. ([headless](https://code.claude.com/docs/en/headless))
- `--allowedTools "Read"` lets the Read tool run without prompting. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- `--max-turns 10` and `--max-budget-usd 0.50` are the two stops. The numbers are placeholders chosen by this lesson, not recommended values. Pick your own. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- `| jq '.structured_output'` pipes the JSON into `jq`, which prints only that one field. ([headless](https://code.claude.com/docs/en/headless))

**Known weakness, left in on purpose:** this command makes none of the three checks. If the run fails, `jq` prints `null` or an error, and you cannot tell why. Part 2 fixes that.

### Part 2 — a wrapper that handles failure (learning prototype)

```python
import json
import subprocess
import sys

SCHEMA = {"type": "object",
          "properties": {"functions": {"type": "array", "items": {"type": "string"}}},
          "required": ["functions"]}
CMD = ["claude", "-p", "Extract function names from auth.py",
       "--output-format", "json", "--json-schema", json.dumps(SCHEMA),
       "--allowedTools", "Read", "--permission-mode", "dontAsk",
       "--max-turns", "10", "--max-budget-usd", "0.50"]

try:
    proc = subprocess.run(CMD, capture_output=True, text=True, timeout=300)
except subprocess.TimeoutExpired:
    sys.exit("FAIL: timed out after 300 seconds")

try:
    data = json.loads(proc.stdout)
except json.JSONDecodeError:
    sys.exit(f"FAIL: exit {proc.returncode}, no JSON on stdout: {proc.stderr[:200]}")
if not isinstance(data, dict):
    sys.exit("FAIL: stdout is JSON but not an object")

print("session:", data.get("session_id"), "subtype:", data.get("subtype"),
      "cost estimate:", data.get("total_cost_usd"), file=sys.stderr)

if proc.returncode != 0 or data.get("is_error"):
    sys.exit(f"FAIL: exit {proc.returncode}, subtype {data.get('subtype')}")
if "structured_output" not in data:
    sys.exit("FAIL: the run ended without structured_output")

functions = data["structured_output"].get("functions")
if not isinstance(functions, list) or not all(isinstance(f, str) for f in functions):
    sys.exit("FAIL: structured_output has the wrong shape")
print(json.dumps({"functions": functions}))
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the same docs command. The `claude` flags come from the docs. The Python around them (`subprocess`, `json`, `sys`) is standard-library glue written for this lesson. resources.md has no reference code for it and no facts about it, so treat that glue as unverified until you run it. Source for the flags: [headless](https://code.claude.com/docs/en/headless), [CLI reference](https://code.claude.com/docs/en/cli-reference)

**What each important part does**

- `SCHEMA` is the same schema as Part 1, written as a Python dictionary. `json.dumps(SCHEMA)` turns it into the JSON text the flag expects.
- `CMD` is the command as a list, one item per word. No shell is involved, so there are no quoting problems.
- `"--permission-mode", "dontAsk"` makes the rule explicit: anything that would prompt is denied. Only calls that need no approval, and the allowed `Read`, can run. ([permission modes](https://code.claude.com/docs/en/permission-modes))
- `subprocess.run(..., capture_output=True, text=True, timeout=300)` starts the process, waits for it, and collects stdout and stderr as text. `timeout=300` is a wall-clock limit of five minutes. The wall-clock limit is this lesson's advice. The docs give `--max-turns` and `--max-budget-usd`, and neither one limits time.
- The first `try` / `except` handles the timeout. The script stops with a clear message instead of hanging.
- The second `try` / `except` handles output that is not JSON. That is what you get when a flag is invalid: the error is on stderr and the run never started. So the message includes the first 200 characters of stderr. ([headless](https://code.claude.com/docs/en/headless))
- The script parses stdout **before** it looks at the exit code. A failure inside the run is printed as the result on stdout, so a failed run can still carry a subtype, a session ID and a cost. ([headless](https://code.claude.com/docs/en/headless), [agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- The `print(..., file=sys.stderr)` line is the log line. It runs for failed runs too. It goes to stderr so that stdout holds only the final data. Logging these fields on every run is this lesson's advice.
- `data.get("subtype")` uses `.get`, not `data["subtype"]`. The docs we checked do not confirm that key in the CLI's JSON (section 3.5). `.get` returns `None` instead of crashing if the key is missing.
- **Check 1 and check 2:** `proc.returncode != 0 or data.get("is_error")`. Non-zero exit means the run failed. `is_error` catches a failure hiding behind a `success` subtype. ([headless](https://code.claude.com/docs/en/headless), [structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs))
- **Check 3:** `"structured_output" not in data`. The docs say to check that the field is present before using it. ([headless](https://code.claude.com/docs/en/headless))
- The last check validates the data again in your own code. This is this lesson's advice: the output is still untrusted input, and `format` is not enforced by Claude Code. ([headless](https://code.claude.com/docs/en/headless)) Here it is a hand-written shape check to keep the sample short. In the lab you will use your topic 1.3 schema validation instead.
- `sys.exit("...")` with a message prints the message to stderr and exits with code 1. So the wrapper itself obeys the rule from section 3.1: 0 for success, non-zero for failure.

**What this prototype does not do**

- It gives every failure the same exit code, 1. A caller cannot tell "limit hit" from "bad output" from "not signed in". You will add distinct exit codes in the practice exercise.
- It does not retry anything.
- It does not check `stop_reason` for a refusal. ([agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- It does not use `--bare`, so it loads whatever hooks, MCP servers and CLAUDE.md the folder has. ([headless](https://code.claude.com/docs/en/headless))
- When the timeout fires, the process is stopped from outside. The docs say a run ended by SIGTERM leaves the in-progress turn unfinished, with no result recorded (section 6). Expect no result after a timeout either.

### Part 3 — a verifier that does not trust Claude (added 2026-11) (learning prototype)

The wrapper from Part 2 is changed to save its JSON result to a file, for example `runs/latest.json`. This separate script then checks the work.

```python
import json
import pathlib
import subprocess
import sys

record = pathlib.Path(sys.argv[1])
if not record.exists():
    sys.exit("ALERT: no run record found, the schedule may have been skipped")

data = json.loads(record.read_text())
if data.get("is_error") or "structured_output" not in data:
    sys.exit(f"FAIL: run reported a problem, subtype {data.get('subtype')}")

check = subprocess.run(["python", "-m", "pytest", "-q"],
                       capture_output=True, text=True, timeout=600)
if check.returncode != 0:
    sys.exit("FAIL: the run said it was done, but the tests fail\n" + check.stdout[-500:])
print("PASS: record present and tests pass independently")
```

Not run by the content team — you will run and verify it in the lab.

This is glue written for this lesson. resources.md has no reference code for it, so treat it as unverified. The ideas come from the docs: give Claude a check that returns pass or fail, and ask for evidence you can read. ([best practices](https://code.claude.com/docs/en/best-practices))

- The first check turns a missing record into an alert. This is this lesson's advice.
- The second check reuses the three checks from section 4. `is_error` and `structured_output` are not trusted blindly.
- The `pytest` call is the independent check. It runs the tests again, so it does not depend on what Claude said. `pytest` is a placeholder for your own test command.
- **Fault-injection check of the checker** (this lesson's advice): plant a test you know fails, run the verifier, and confirm it prints FAIL. A verifier that has never failed is unproven.

### Part 4 — a scheduled run in GitHub Actions (added 2026-11) (learning prototype)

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
            --max-turns 10
```

Not run by the content team — you will run and verify it in the lab.

Copied from the docs, with one line added: `--max-turns 10`. The page lists `--max-turns` as a cost control, but its sample does not use it. The number is a placeholder. Source: [GitHub Actions](https://code.claude.com/docs/en/github-actions)

- `on: schedule` with `cron: "0 9 * * *"` is the trigger. GitHub runs scheduled workflows only from the default branch. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- `${{ secrets.ANTHROPIC_API_KEY }}` keeps the key out of the file. Never commit keys. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- `--allowedTools` grants only the two read-style GitHub tools. Without a grant, a plain-text prompt gets no shell or GitHub API access. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- Other cost controls the page names: workflow-level timeouts and GitHub concurrency controls. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- Events no user authors, such as `schedule`, skip the write-access check, but the bot-actor check still applies. GitHub attributes a scheduled run to a repository user, usually the one who last changed the `cron` line. If that user is a bot, list it in `allowed_bots`. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- By default the result appears in the workflow run log. Read it there, then check the work as in Part 3.

### Part 5 — a Stop hook, a batch loop and OS cron (added 2026-11) (learning prototype)

**A `Stop` hook** saved as `.claude/settings.json`. It blocks "done" until a check passes. Copied unchanged from the docs. Swap in your own check command for a Python repo. That swap is your task and is not in the docs. Source: [best practices](https://code.claude.com/docs/en/best-practices)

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

Not run by the content team — you will run and verify it in the lab.

`1>&2` sends the check's output to stderr, which goes back to Claude as the reason. `|| exit 2` turns a failed check into exit code 2, which sends Claude back to work. Remember the cap: after eight blocks in a row, Claude Code lets the turn end. Do not add `--bare`, because it skips hooks. ([best practices](https://code.claude.com/docs/en/best-practices))

**A batch loop with a verdict.** Copied unchanged from the docs. Source: [best practices](https://code.claude.com/docs/en/best-practices)

```bash
for file in $(cat files.txt); do
  claude --bare -p "Migrate $file to the new logger API and commit. Reply OK or FAIL." \
    --allowedTools "Read,Edit,Bash(git add *),Bash(git commit *)" \
    --permission-mode dontAsk \
    --max-turns 20
done
```

Not run by the content team — you will run and verify it in the lab.

The page says a run that hits the turn limit exits with an error. It also says to try it on three files first, then run the rest. The `OK` or `FAIL` reply is Claude's claim. Check it with a separate verifier. This loop has no spend limit; add `--max-budget-usd`. ([best practices](https://code.claude.com/docs/en/best-practices))

**Local scheduling with OS cron (your own design, not in the docs).** Put the Part 2 wrapper and the Part 3 verifier in a small shell script. Set `ANTHROPIC_API_KEY` inside that script, because cron does not load your shell profile. Have cron call the script at a time a few minutes past the hour. Add `--bare`, `--max-turns` and `--max-budget-usd` to the `claude` command. Test the whole chain first with a stub script that prints canned JSON. Whether `claude -p` behaves differently under cron or launchd (environment, keychain, working directory) was not found in the docs. Check it in the lab. (This lesson's advice.)

### Part 6 — reading a stream and gating on `system/init` (added 2026-11, deepening) (learning prototype)

First the docs command that prints partial tokens as they arrive. Copied unchanged. Source: [headless](https://code.claude.com/docs/en/headless)

```bash
claude -p "Write a poem" --output-format stream-json --verbose --include-partial-messages | \
  jq -rj 'select(.type == "stream_event" and .event.delta.type? == "text_delta") | .event.delta.text'
```

Not run by the content team — you will run and verify it in the lab.

`select(...)` keeps only token events. `.event.delta.text` is the text piece. `-r` prints raw text and `-j` joins the pieces with no newline, so the poem reads as one stream.

Now a Python reader. The `claude` flags come from the docs. The Python is glue written for this lesson. It treats `system/init` as `type` `"system"` with `subtype` `"init"`. The docs write it as `system/init`, and the exact key names were not confirmed. Check one real line first.

```python
import json
import subprocess
import sys

CMD = ["claude", "-p", "Extract function names from auth.py",
       "--bare", "--strict-mcp-config",
       "--output-format", "stream-json", "--verbose",
       "--allowedTools", "Read", "--permission-mode", "dontAsk",
       "--max-turns", "10", "--max-budget-usd", "0.50"]

result = None
proc = subprocess.Popen(CMD, stdout=subprocess.PIPE, text=True)
for line in proc.stdout:
    try:
        event = json.loads(line)
    except json.JSONDecodeError:
        continue
    if event.get("type") == "system" and event.get("subtype") == "init":
        if event.get("mcp_server_errors") or event.get("plugin_errors"):
            proc.kill()
            sys.exit("FAIL: init reported MCP or plugin errors")
    if event.get("type") == "result":
        result = event
proc.wait()

if result is None:
    sys.exit(f"FAIL: exit {proc.returncode}, no result message")
if proc.returncode != 0 or result.get("is_error"):
    sys.exit(f"FAIL: exit {proc.returncode}, subtype {result.get('subtype')}")
print(result.get("subtype"), result.get("num_turns"), result.get("total_cost_usd"))
```

Not run by the content team — you will run and verify it in the lab.

- `--bare` needs `ANTHROPIC_API_KEY` set. `--strict-mcp-config` means no repository MCP servers load. ([headless](https://code.claude.com/docs/en/headless))
- The loop reads one event per line while the run goes. A line that is not JSON is skipped.
- The init gate follows the docs' advice that a CI gate can fail on a non-empty `mcp_server_errors`. It uses `.get`, because the key is omitted when there are no errors. ([headless](https://code.claude.com/docs/en/headless))
- The script keeps the **last** `result` event, found by `type`, because a message can follow a result. ([headless](https://code.claude.com/docs/en/headless))
- `proc.kill()` is a hard kill. No result and no telemetry flush follow it. That is fine for a job you are failing anyway.
- It does not set a wall-clock timeout, does not check `structured_output` and does not read stderr. Add those from Part 2.

### Part 7 — only the MCP servers you name, and a permission-prompt tool (added 2026-11, deepening) (learning prototype)

```bash
claude --strict-mcp-config --mcp-config ./mcp.json
claude -p --mcp-config ./mcp.json --permission-prompt-tool mcp__permissions__approve "query"
```

Two separate examples from the CLI reference, unchanged. The first line is shown without `-p` and without a prompt, exactly as the reference shows it. The file `./mcp.json` and a `permissions` server with an `approve` tool are the docs' placeholders. Source: [CLI reference](https://code.claude.com/docs/en/cli-reference)

Not run by the content team — you will run and verify it in the lab.

- Line 1 loads only `./mcp.json`, ignoring `.mcp.json` and other places.
- Line 2 sends permission requests to the tool `approve` on the server named `permissions`. If that tool is missing, the run exits with code 1 on the first tool call (section 3.15).
- Add `--max-turns` and `--max-budget-usd` before real use. Neither line has them.

**Part 7b: a small permission server (learning prototype).** The two lines above need a server behind them. This one allows the `Read` tool and denies everything else with a reason. The contract it follows is in section 3.15 ([errors](https://code.claude.com/docs/en/errors.md#permission-prompt-tool-returned-an-invalid-result)).

```python
# perm_server.py
import json

from mcp.server.fastmcp import FastMCP

mcp = FastMCP("permissions")


@mcp.tool(structured_output=False)
def approve(tool_name: str, input: dict) -> str:
    """Decide one permission request. Return one text block of JSON."""
    if tool_name == "Read":
        # v2.1.86 to v2.1.206 needed "updatedInput": {} on an allow.
        return json.dumps({"behavior": "allow"})
    return json.dumps({"behavior": "deny",
                       "message": f"{tool_name} is not allowed in this run"})


if __name__ == "__main__":
    mcp.run()
```

And a config file to load it. Save as `mcp.json`:

```json
{"mcpServers": {"permissions": {"command": "python", "args": ["perm_server.py"]}}}
```

Run it with: `claude -p "Read auth.py and name its functions" --mcp-config ./mcp.json --strict-mcp-config --permission-prompt-tool mcp__permissions__approve --max-turns 10 --max-budget-usd 0.50`

Not run by the content team — you will run and verify it in the lab.

What comes from the docs and what is a guess:

- **From the docs:** the return shape (one text block holding `{"behavior": "allow"}` or `{"behavior": "deny", "message": ...}`), the need to switch off `structuredContent` (`structured_output=False` for `FastMCP` from `mcp.server`), the full tool name `mcp__permissions__approve`, and the flags. ([errors](https://code.claude.com/docs/en/errors.md#permission-prompt-tool-returned-an-invalid-result), [CLI reference](https://code.claude.com/docs/en/cli-reference))
- **Guesses, written for this lesson:** the import path `mcp.server.fastmcp` (the docs say only "`FastMCP` or `MCPServer` from `mcp.server`"; check your installed package), `mcp.run()`, the argument names `tool_name` and `input` that Claude Code sends, and the `mcpServers` layout of `mcp.json`. The brief has no source for any of these. If the first run says the tool was not found or rejects the arguments, lab step 23c shows how to find the real names.
- `@mcp.tool(structured_output=False)` is the line that matters most. Without it your MCP library may attach `structuredContent`, and Claude Code then reports `Permission prompt tool returned an invalid result` and does not run the call.
- The `if tool_name == "Read"` rule is the whole policy. Everything else gets a deny with a message that Claude can read. Because a malformed answer is also a deny, a broken server fails closed, but it fails with a confusing error. Test it with a stub run first.
- It is a prototype: no logging, no allow list file, no input checks. A real host should log every decision.

### Part 8 — system prompt files and inline subagents (added 2026-11, deepening) (learning prototype)

```bash
claude -p --append-system-prompt-file ./style.md --append-system-prompt "Always reply in French" "Summarize README.md"
claude --agents '{"reviewer":{"description":"Reviews code","prompt":"You are a code reviewer"}}'
```

Two separate examples from the CLI reference, unchanged. The `./style.md` file is yours to write. Source: [CLI reference](https://code.claude.com/docs/en/cli-reference)

Not run by the content team — you will run and verify it in the lab.

- Line 1 appends the file contents first, then a blank line, then the inline text, to the default prompt. The default prompt stays. Keep prompt files under version control (section 6 advice).
- Line 2 defines one subagent named `reviewer` with a description and a prompt. It is shown without `-p`, as in the reference. For a script add `--print`; the value can then also be a file path.
- If you resume a session later, the first prompt is reused (section 3.14). Test by changing `style.md` and resuming.

### Part 9 — a hardened container and a telemetry environment (added 2026-11, deepening) (learning prototype)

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

Copied unchanged from the secure-deployment page. The paths, the seccomp profile, the proxy socket and `agent-image` are the docs' placeholders. A read-only `/workspace` means the agent cannot edit code, so this fits a read-only review job. Source: [secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)

Not run by the content team — you will run and verify it in the lab.

- `--cap-drop ALL` and `no-new-privileges` remove extra Linux powers. `--read-only` plus size-limited `--tmpfs` leave only small scratch areas writable.
- `--network none` removes direct network access. Model traffic must then go through the mounted proxy socket, where an allowlist and credential injection live. ([secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- `--memory`, `--cpus` and `--pids-limit` bound what one runaway job can take.
- Docker may not be installed on your machine. If so, read this as a checklist.

```bash
CLAUDE_CODE_ENABLE_TELEMETRY=1
CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1
OTEL_TRACES_EXPORTER=otlp
OTEL_METRICS_EXPORTER=otlp
OTEL_LOGS_EXPORTER=otlp
OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
OTEL_EXPORTER_OTLP_ENDPOINT=http://collector.example.com:4318
```

Copied unchanged from the hosting page (an `.env` block). The collector address is a placeholder. For short tasks the observability page also sets the three export intervals to `1000`. That is a separate sample there, not merged here. Sources: [hosting](https://code.claude.com/docs/en/agent-sdk/hosting), [observability](https://code.claude.com/docs/en/agent-sdk/observability)

Not run by the content team — you will run and verify it in the lab.

The first line is required. The second enables beta traces. The next three choose the exporters. The last two pick the protocol and the collector. You need a collector that accepts OTLP; Claude Code needs nothing else installed. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))

---

## 6. Real-world use

A production scripted run keeps the same skeleton: one command, JSON out, three checks. The differences are in what surrounds it.

**A repeatable environment**

- Use `--bare`, so the run does not depend on hooks, skills, MCP servers or a CLAUDE.md that happen to be on the machine. It needs `ANTHROPIC_API_KEY`. The docs recommend it for scripted calls "that don't need hooks", so skip it if the run needs a hook. Before v2.1.286, the bare-mode limits on MCP, system reminders and background tasks held only partly (section 3.8). ([headless](https://code.claude.com/docs/en/headless))
- Add instructions with `--append-system-prompt "..."`. It adds to Claude Code's default prompt and keeps it. `--system-prompt` replaces the whole prompt. ([headless](https://code.claude.com/docs/en/headless), [CLI reference](https://code.claude.com/docs/en/cli-reference))
- Pin the Claude Code version, because flags and defaults change between versions (see Maturity at the top).
- This lesson's advice: keep prompts in files under version control and pass context by stdin, so a run can be replayed.

**Permissions**

- Pass a small, explicit allow list, and let everything else be denied. ([permission modes](https://code.claude.com/docs/en/permission-modes))
- `--permission-prompts none` (v2.1.259 or later) denies anything that would prompt, instead of waiting on a host. Claude is told that nobody can approve and not to retry. Earlier versions reject the flag with an unknown-option error. The final result lists the denied calls in `permission_denials`. ([headless](https://code.claude.com/docs/en/headless))

```bash
claude -p "Update the dependency pins and run the tests" --permission-mode auto --permission-prompts none
```

Command copied from the docs, unchanged. Label: **learning prototype** (it has no turn limit and no spend limit; add both before real use). Source: [headless](https://code.claude.com/docs/en/headless)

Not run by the content team — you will run and verify it in the lab.

- This lesson's advice: for any run that edits files, use a throwaway working directory or a container. Prefer an allow list over `bypassPermissions`.

**Sessions across steps**

A pipeline often has several steps that should share one conversation. Capture the session ID from the first run and resume it in the second. `--continue` continues the most recent conversation. `--resume <id>` continues a specific one. ([headless](https://code.claude.com/docs/en/headless))

```bash
session_id=$(claude -p "Start a review" --output-format json | jq -r '.session_id')
claude -p "Continue that review" --resume "$session_id"
```

Commands copied from the docs, unchanged. Label: **learning prototype**. Source: [headless](https://code.claude.com/docs/en/headless)

Not run by the content team — you will run and verify it in the lab.

- `$( ... )` runs the command inside and stores what it printed in the variable `session_id`.
- `jq -r '.session_id'` prints that one field as raw text, without quote marks.
- `--resume "$session_id"` continues that exact conversation.
- `--no-session-persistence` (print mode only) stops sessions being saved to disk. Such a session cannot be resumed. ([CLI reference](https://code.claude.com/docs/en/cli-reference))

**Cost**

- `total_cost_usd` is a client-side estimate. It is computed from a price table bundled when Claude Code was built. It is not billing data. The docs say not to bill end users or make financial decisions from it. ([cost tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- With `--continue` or `--resume`, the reported cost is the whole conversation's total, earlier runs included. But `--max-budget-usd` does not count totals restored from earlier runs. So a resumed run gets a fresh budget. ([headless](https://code.claude.com/docs/en/headless), [CLI reference](https://code.claude.com/docs/en/cli-reference))

**Failures and retries**

- `--fallback-model sonnet,haiku` switches automatically to the listed models, in order, when the primary model is overloaded or unavailable. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- With `--output-format stream-json` (which needs `--verbose`), Claude Code emits a `system/api_retry` event before each retry. It has the fields `attempt`, `max_retries`, `retry_delay_ms`, `error_status` and `error`. The error categories include `authentication_failed`, `rate_limit`, `overloaded`, `billing_error`, `server_error` and `max_output_tokens`. In this format, find the final result by looking for the message whose `type` is `result`. ([headless](https://code.claude.com/docs/en/headless))
- This lesson's advice: retry only failures that are likely to pass next time, such as a rate limit, an overloaded model or a network fault. Do not retry `error_max_turns` with the same limits, and do not retry `error_max_budget_usd`. Both will repeat the cost.

**Stopping a run**

- Signals were defined in section 3.1. SIGTERM ends a `claude -p` run with exit code 143. It leaves the in-progress turn unfinished, with no result recorded. Send SIGINT first to end the turn cleanly. ([headless](https://code.claude.com/docs/en/headless))
- A `claude -p` run can stay open after Claude's turn, waiting for background work. The default cap on that idle wait is 10 minutes. The environment variable `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS` changes it, and `0` means no cap. In bare mode, background tasks are off. ([headless](https://code.claude.com/docs/en/headless))

**Logging and secrets**

This lesson's advice: log the `session_id`, exit code, subtype and `total_cost_usd` of every run. Never log the API key or the token.

**Scheduled runs in production (added 2026-11)**

- **Pick the route by where the files live.** Cloud for work that must run without your machine. Desktop for local files. `/loop` only for polling in a session you have open. ([scheduled tasks](https://code.claude.com/docs/en/scheduled-tasks.md))
- **Watch the first runs.** The docs say to "watch the first few runs of anything new before trusting it unattended". For Desktop tasks, click Run now after creating the task and approve any prompts, so later runs skip them. ([best practices](https://code.claude.com/docs/en/best-practices), [desktop scheduled tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks))
- **Protect `main`.** Before leaving a cloud task running, set a GitHub branch rule it cannot bypass. Claude pushes to `claude/` branches, and a person merges. ([best practices](https://code.claude.com/docs/en/best-practices), [routines](https://code.claude.com/docs/en/routines.md))
- **Trim what it can reach.** Remove connectors the task does not need. A blocked network host fails with an error such as `403` or `ENOTFOUND`. ([routines](https://code.claude.com/docs/en/routines.md))
- **Mind the cloud limits.** Per hour, with no overage: 100 scheduled runs per account. Run now plus API fires plus re-running a one-off task: 30 per task. Runs also draw down subscription usage, and without usage credits extra runs are rejected until the window resets. Over the limit, a scheduled run waits until the limit resets; Run now and API fires fail instead. ([routines](https://code.claude.com/docs/en/routines.md))
- **Fire a task from your own code.** The API trigger takes an HTTP POST to `https://api.anthropic.com/v1/claude_code/routines/<trigger id>/fire` with `Authorization: Bearer <token>`, `anthropic-beta: experimental-cc-routine-2026-04-01` and `anthropic-version: 2023-06-01`, and an optional body `{"text": "..."}`. The response has `claude_code_session_id` and `claude_code_session_url`. A wrong token gives `401`. The `text` arrives wrapped in a block labelled untrusted data. The trigger and its token are managed on the web only. ([routines](https://code.claude.com/docs/en/routines.md))
- **Put timing guards in the prompt.** For example, "If it's after 5pm, skip the review". ([desktop scheduled tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks))
- **Heartbeat and alert.** Every run writes a record, failures included. Alert on a missing record. (This lesson's advice.)
- **Idempotence.** Write the prompt so a re-run or catch-up run does no harm, for example "if a branch for today already exists, stop". (This lesson's advice.)
- **Write runs in a fresh clone, throwaway branch or worktree (a separate checkout of the same git repository in its own folder),** and let a person merge. Pin the permission mode and tool list in the script, because the `-p` default changed at v2.1.302. (This lesson's advice.)

**A production fleet of scripted jobs (added 2026-11, deepening)**

- **Per job type, one identity.** A dedicated API key from its own Console workspace (own spend limit and rate limit), a repository-scoped GitHub token, a read-only mount unless the job must edit. ([secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment), [costs](https://code.claude.com/docs/en/costs.md)) The one-job-one-key split is this lesson's advice.
- **Isolation.** A container as in section 5, Part 9, or the sandbox runtime for lighter cases. Egress through a proxy with a domain allowlist. ([secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **Config.** `--bare`, `--strict-mcp-config`, an `--append-system-prompt-file` from version control, and a gate on `system/init` errors. ([headless](https://code.claude.com/docs/en/headless), [CLI reference](https://code.claude.com/docs/en/cli-reference))
- **Identity of a run.** Pass `--session-id` with a UUID you generate, and log it with the job ID. (This lesson's advice.)
- **Telemetry.** OTel with `OTEL_SERVICE_NAME` and `OTEL_RESOURCE_ATTRIBUTES` tags, short export intervals for short jobs, and `CLAUDE_CODE_OTEL_DIAG_STDERR=1` while you set it up. Pass `TRACEPARENT` so each run joins your job's trace. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **Alerts.** Cost and turns against a baseline, any error result, a missing heartbeat, and sign-in expiry (`claude auth status --text`, run from a daily check). (This lesson's advice, using the commands the docs name.)
- **Concurrency.** A worker pool sized from organization TPM and RPM, not CPU; lower it when `rate_limit` or `overloaded` retries appear. (This lesson's advice.)

**Running from OS cron or launchd (added 2026-11, deepening).** No official page covers it. These facts from the authentication page matter: credentials may sit in the macOS Keychain or in `~/.claude/.credentials.json`; `ANTHROPIC_API_KEY` is "always used when present" in `-p`; and `CLAUDE_CODE_OAUTH_TOKEN` is the documented route "where browser login isn't available". ([authentication](https://code.claude.com/docs/en/authentication)) Whether a cron job can reach the macOS Keychain is **not documented**, so do not depend on it. This lesson's advice: set `PATH`, `HOME`, `ANTHROPIC_API_KEY` and the working directory explicitly inside the job, send stdout and stderr to a dated log file, and test with a stub script before using the real model.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **The limits are yours to set.** `--max-turns` has no default. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- **The budget is not exact.** Spend can pass `--max-budget-usd` by up to the cost of the last response, plus running subagents. ([agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- **The cost number is an estimate**, not billing data. ([cost tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- **Schema validation has gaps.** `format` is not enforced. ([headless](https://code.claude.com/docs/en/headless)) The Agent SDK docs say validation uses JSON Schema draft-07, so schemas that declare a newer version are rejected. ([structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs))
- **A valid shape is not a correct answer.** Validation checks that `functions` is a list of strings. It does not check that the names are really in the file. This is this lesson's own point, not a statement from the docs.
- **The interface is still changing.** See Maturity at the top. A script that works today may behave differently after an upgrade.

**Trade-off: `--bare` or not**

| | With `--bare` | Without `--bare` |
|---|---|---|
| Same behaviour on every machine | Yes | No, it depends on what is found locally |
| Loads your CLAUDE.md, hooks, MCP servers | No | Yes, even in a folder you never trusted |
| Sign-in | `ANTHROPIC_API_KEY` or `apiKeyHelper` only | Also `CLAUDE_CODE_OAUTH_TOKEN` and saved logins |

Source: [headless](https://code.claude.com/docs/en/headless), [authentication](https://code.claude.com/docs/en/authentication).

**Alternatives**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| Interactive Claude Code (topics 3.1 to 3.4) | A person sees each step and answers each prompt. | Cannot run in a pipeline. |
| The Agent SDK as a Python or TypeScript package | The same tools, agent loop and context management, called from your own code instead of a command line. ([headless](https://code.claude.com/docs/en/headless)) In Python, a single-shot `query()` yields the error result and then raises an error, so you wrap the loop in `try` / `except`. ([agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) | More code to write. Topic 6.1 teaches it. |
| `--output-format stream-json` | Events as the run goes, including retries and permission denials. ([headless](https://code.claude.com/docs/en/headless)) | You must read many lines and pick out the `result` message yourself. |

**When not to use a scripted run**

- **In a folder you do not trust, without `--bare`.** Hooks and MCP servers from that folder run with no trust dialog. ([headless](https://code.claude.com/docs/en/headless))
- **With `bypassPermissions` outside an isolated environment.** The docs keep that mode for CI and containers. ([agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- **When a person must approve each action.** In a scripted run, a call that needs approval is denied, not held for review. ([permission modes](https://code.claude.com/docs/en/permission-modes)) Topic 10.6 covers approval gates.
- **When you would bill someone from `total_cost_usd`.** The docs say not to. ([cost tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**Limits of scheduled runs (added 2026-11)**

- **Research preview.** Cloud scheduled tasks may change. Cloud tasks need a claude.ai login, not an API key. ([routines](https://code.claude.com/docs/en/routines.md), [best practices](https://code.claude.com/docs/en/best-practices))
- **Cloud tasks have no local files** (a fresh clone each run) and a one-hour minimum interval. Tasks belong to your account, are not shared with teammates, and count against your usage. ([scheduled tasks](https://code.claude.com/docs/en/scheduled-tasks.md), [routines](https://code.claude.com/docs/en/routines.md))
- **Local schedules need a live machine.** Desktop tasks need the app open and the computer awake. `/loop` needs an open, idle session and expires after 30 days. ([desktop scheduled tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks), [scheduled tasks](https://code.claude.com/docs/en/scheduled-tasks.md))
- **Start times are not exact.** Cloud runs on the hour can start several minutes late. `/loop` has jitter. ([routines](https://code.claude.com/docs/en/routines.md), [scheduled tasks](https://code.claude.com/docs/en/scheduled-tasks.md))
- **History status is not a verdict.** Succeeded means the session ended, not that the work is right. ([routines](https://code.claude.com/docs/en/routines.md))
- **A saved prompt cannot give consent.** A scheduled prompt is not live user input, so you must pre-set the permissions. If you do not, a cloud run can stop and wait on a permission prompt until someone answers it. ([routines](https://code.claude.com/docs/en/routines.md))
- **Auto mode is not a safety guarantee,** and needs a supported model (for example Sonnet 4.6 or later, Opus 4.6 or later on the Anthropic API). Deterministic limits and `deny` rules are stronger. ([permission modes](https://code.claude.com/docs/en/permission-modes), [best practices](https://code.claude.com/docs/en/best-practices))
- **No documented machine-readable result for `/schedule` runs.** The docs describe only History status and the run transcript. For a verdict a script can read, use a run you control (`claude -p` or GitHub Actions) that writes a result file.
- **GitHub schedules can pause.** Scheduled workflows run only from the default branch, and a public repository's schedule is disabled after 60 days without activity. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- **Stop-hook limits.** It gives up after eight blocks in a row, and `--bare` skips it. ([best practices](https://code.claude.com/docs/en/best-practices))

**Alternatives for scheduling (added 2026-11)**

| Route | Strength | Trade-off |
|---|---|---|
| Cloud scheduled task | Runs with your machine off. | Research preview, no local files, claude.ai login, 1-hour minimum. |
| Desktop scheduled task | Local files and tools. | Machine must be on and awake. |
| GitHub Actions cron | Longest-established scheduler. Result in the workflow log. | Needs GitHub setup, secrets and tool grants. |
| OS cron or launchd (this lesson's design) | Cheapest lab route, full control of the verifier. | Not in the docs; you own the environment and the alerting. |
| `/loop` | 1-minute interval, quick polling. | Session-scoped, expires, no catch-up. |

**Limits and trade-offs of the deepening material (added 2026-11, deepening)**

- **Stream input is a guess.** The stdin line shape is undocumented for the CLI. A hand-written client can break on an upgrade. If you need two-way streaming, the Agent SDK wraps this for you (topic 6.1). ([issue 44911](https://github.com/anthropics/claude-code/issues/44911), [streaming input](https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode))
- **Silent skips.** An invalid MCP entry is skipped with no warning when stderr is captured. Gate on `mcp_server_errors`. ([headless](https://code.claude.com/docs/en/headless))
- **`--strict-mcp-config` and `--bare` trade convenience for safety.** Servers and CLAUDE.md you expected will not load. Pass them on purpose.
- **Replacing the system prompt removes guidance.** Use an append flag unless the run is a non-coding agent. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- **A permission host can stall a run,** and a wrong answer shape is a deny. With a host and no `--permission-prompts none`, "your run waits for that host to answer each permission request". A host that returns anything but one text block of the documented JSON makes the waiting call fail with `Permission prompt tool returned an invalid result`. The contract is documented (section 3.15), but it changed between versions (the `updatedInput: {}` rule for v2.1.86 to v2.1.206), and an MCP library can break it by adding `structuredContent`. Prefer rules plus `dontAsk` unless you truly need a program to decide. ([headless](https://code.claude.com/docs/en/headless), [errors](https://code.claude.com/docs/en/errors.md#permission-prompt-tool-returned-an-invalid-result))
- **Egress controls have holes.** Allowed domains can still receive stolen data. Domain fronting may pass a proxy that does no TLS inspection. Some programs ignore proxy variables. A shared host kernel remains a risk with containers and the sandbox runtime. ([secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **Read-only mounts still leak.** `.env`, `.npmrc`, `*.pem` and credential files inside the mounted code are readable. ([secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **Telemetry is lossy for killed runs,** and failures to export are silent by default. Content logging flags put prompts into your monitoring system. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **OTel traces are beta;** span names may change. ([monitoring](https://code.claude.com/docs/en/monitoring-usage))
- **No official alert recipe and no concurrency cap guidance.** Thresholds and pool sizes are your own design.
- **Hosting limits.** No top-level session timeout, memory growth over long sessions, no per-subagent deadline. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
- **GitHub trigger.** Research preview, hourly caps drop events with unknown numbers, and PR text is written by outsiders. ([routines](https://code.claude.com/docs/en/routines.md))

**When not to run unattended (added 2026-11):** when you cannot answer the five questions in section 3.11, and when you cannot say what a person reviews before anything is merged or deployed. Do not trust a model-judged check (Claude's summary, the classifier) as the only gate. ([best practices](https://code.claude.com/docs/en/best-practices))

---

## 8. Common mistakes

**1. Checking only the exit code**

- *How to spot it:* the script reports success, but the data is missing or the answer is a refusal.
- *How to fix it:* also check `is_error`, and check that `structured_output` is present. `is_error` can be `true` on a `success` subtype. ([structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs))

**2. Using `structured_output` without checking it exists**

- *How to spot it:* a `KeyError` in Python, or `null` from `jq`, on some runs only.
- *How to fix it:* test that the field is present first. A run that ends without valid structured output has no such field. ([headless](https://code.claude.com/docs/en/headless))

**3. Pulling data out of the `result` text**

- *How to spot it:* regular expressions or string splitting applied to `result`. The script breaks when the wording changes.
- *How to fix it:* use `--json-schema` and read `structured_output`. ([headless](https://code.claude.com/docs/en/headless)) (The "do not parse the text" rule is this lesson's advice.)

**4. Reading the answer from the `StructuredOutput` tool call**

- *How to spot it:* code that searches the stream for a `tool_use` block named `StructuredOutput`.
- *How to fix it:* read `structured_output` on the result message instead. ([structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs))

**5. No turn limit and no spend limit**

- *How to spot it:* the command has neither `--max-turns` nor `--max-budget-usd`. A run goes on far longer, or costs far more, than expected.
- *How to fix it:* set both on every scripted run. Add a wall-clock timeout around the process too (this lesson's advice). ([CLI reference](https://code.claude.com/docs/en/cli-reference))

**6. A turn limit that leaves no room for the answer**

- *How to spot it:* the run did its tool calls, then ended with `error_max_turns` and no final answer.
- *How to fix it:* count one turn per pass with tool calls, plus one for the final reply. Raise the limit by at least that one. ([agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**7. Expecting a permission prompt**

- *How to spot it:* the task is not done, and the result says a tool call was denied. On v2.1.259 or later with `--permission-prompts none`, the denied calls are listed in `permission_denials`.
- *How to fix it:* approve the needed calls in advance with `--allowedTools`, or choose a permission mode on purpose. ([permission modes](https://code.claude.com/docs/en/permission-modes), [headless](https://code.claude.com/docs/en/headless))

**8. Thinking `--allowedTools` limits the tools**

- *How to spot it:* you listed only `Read`, and Claude still tried another tool.
- *How to fix it:* `--allowedTools` only says what runs without prompting. Use `--tools` to restrict the set, or `--disallowedTools` to remove or deny specific ones. ([CLI reference](https://code.claude.com/docs/en/cli-reference))

**9. A rule with the space missing before `*`**

- *How to spot it:* `Bash(git diff*)` also allows `git diff-index`.
- *How to fix it:* write `Bash(git diff *)`, with the space. ([headless](https://code.claude.com/docs/en/headless))

**10. `--bare` with the wrong sign-in**

- *How to spot it:* an authentication failure only when `--bare` is on. You set `CLAUDE_CODE_OAUTH_TOKEN`, or you rely on a saved login.
- *How to fix it:* set `ANTHROPIC_API_KEY`. Bare mode does not read OAuth credentials, the keychain or `CLAUDE_CODE_OAUTH_TOKEN`. ([headless](https://code.claude.com/docs/en/headless), [authentication](https://code.claude.com/docs/en/authentication))

**11. A stray `ANTHROPIC_API_KEY` in the environment**

- *How to spot it:* you meant to use your subscription, but runs are charged to an API key.
- *How to fix it:* in `-p` mode an `ANTHROPIC_API_KEY` in the environment is always used when present. Unset it if you want the subscription token. ([authentication](https://code.claude.com/docs/en/authentication))

**12. Relying on `format` in the schema**

- *How to spot it:* a field marked `"format": "email"` comes back holding something that is not an email address.
- *How to fix it:* `format` is an annotation only. Validate the value yourself after the run. ([headless](https://code.claude.com/docs/en/headless))

**13. Killing a run with SIGTERM and expecting a result**

- *How to spot it:* exit code 143 and no result.
- *How to fix it:* send SIGINT first to end the turn cleanly. ([headless](https://code.claude.com/docs/en/headless))

**14. Using a flag your version does not have**

- *How to spot it:* an unknown-option error on stderr, for example for `--permission-prompts` before v2.1.259.
- *How to fix it:* check `claude --version`, and pin the version your script was written for. ([headless](https://code.claude.com/docs/en/headless), [setup](https://code.claude.com/docs/en/setup))

**15. Trusting Claude's "OK" or a "Succeeded" row (added 2026-11)**

- *How to spot it:* the only evidence is Claude's summary, a reply of `OK`, or the History status. Nobody re-ran the tests.
- *How to fix it:* ask for the command and its output, and run an independent verifier. History "say[s] how the session ended, not whether Claude completed the work". ([best practices](https://code.claude.com/docs/en/best-practices), [routines](https://code.claude.com/docs/en/routines.md))

**16. Using `/loop` as a nightly job (added 2026-11)**

- *How to spot it:* the job stops when you close the terminal, misses runs, or silently ends after 30 days.
- *How to fix it:* use a cloud task, a Desktop task or GitHub Actions for unattended work. ([scheduled tasks](https://code.claude.com/docs/en/scheduled-tasks.md))

**17. A prompt that does not say what success looks like (added 2026-11)**

- *How to spot it:* every run "finishes", but the output is vague or off target.
- *How to fix it:* make the prompt self-contained and explicit about what to do and what success looks like. A scheduled run cannot ask you. ([routines](https://code.claude.com/docs/en/routines.md))

**18. Scheduling on the hour, or with the wrong time zone (added 2026-11)**

- *How to spot it:* runs start several minutes late, or at an hour you did not expect.
- *How to fix it:* pick a few minutes past the hour. Remember a raw cron expression in a cloud task is read in UTC unless it starts with `CRON_TZ=`. ([routines](https://code.claude.com/docs/en/routines.md))

**19. Leaving a scheduled write task with no branch protection (added 2026-11)**

- *How to spot it:* the task can push straight to `main`.
- *How to fix it:* add a GitHub branch rule it cannot bypass, and let a person merge. ([best practices](https://code.claude.com/docs/en/best-practices))

**20. Not noticing a skipped schedule (added 2026-11)**

- *How to spot it:* a quiet day looks the same as no run at all. Causes: sleeping computer, expired GitHub connection (skips for up to 72 hours, then turns off), 60 days of repository inactivity, a cloud run stalled on a permission prompt.
- *How to fix it:* write a heartbeat record on every run and alert when it is missing. (This lesson's advice.) ([routines](https://code.claude.com/docs/en/routines.md), [GitHub Actions](https://code.claude.com/docs/en/github-actions))

**21. A Stop hook together with `--bare` (added 2026-11)**

- *How to spot it:* the check never runs, and Claude ends its turn with a failing build.
- *How to fix it:* drop `--bare` for that run. `--bare` skips hooks, including those passed with `--settings`. ([best practices](https://code.claude.com/docs/en/best-practices))

**22. Leaving every connector on, with no limits (added 2026-11)**

- *How to spot it:* the task can reach services it does not need, or cost climbs unnoticed.
- *How to fix it:* remove unneeded connectors, set `--max-turns` and `--max-budget-usd`, and use a branch rule. ([routines](https://code.claude.com/docs/en/routines.md), [best practices](https://code.claude.com/docs/en/best-practices))

**23. A broken MCP config that nobody notices (added 2026-11, deepening)**

- *How to spot it:* the run exits 0, but a tool you expected was never used. stderr was captured, so no warning appeared.
- *How to fix it:* read `mcp_server_errors` in `system/init` and fail on a non-empty array. A `url` entry needs a `type`. ([headless](https://code.claude.com/docs/en/headless))

**24. Stream output read by position (added 2026-11, deepening)**

- *How to spot it:* the script takes the last line as the result, and sometimes gets a task notification.
- *How to fix it:* find the message whose `type` is `result`. ([headless](https://code.claude.com/docs/en/headless))

**25. `--input-format stream-json` with an invented line shape (added 2026-11, deepening)**

- *How to spot it:* Claude Code ignores or rejects your stdin lines, and it worked on another version.
- *How to fix it:* the CLI shape is undocumented. Capture a real exchange, pin the version, or use the SDK. ([issue 44911](https://github.com/anthropics/claude-code/issues/44911))

**26. Replacing the system prompt when you meant to add to it (added 2026-11, deepening)**

- *How to spot it:* the agent forgets tool habits or safety rules, and the git status is gone.
- *How to fix it:* use `--append-system-prompt` or its file form. `--system-prompt` drops tool guidance and safety instructions. ([CLI reference](https://code.claude.com/docs/en/cli-reference))

**27. Changing a prompt flag on a resumed run and seeing no effect (added 2026-11, deepening)**

- *How to spot it:* you edited the prompt file, resumed the session, and behaviour is the same.
- *How to fix it:* the prompt is recorded on the first request and reused until compaction. Start a new session, or use `--system-prompt-snapshot off`. ([CLI reference](https://code.claude.com/docs/en/cli-reference))

**28. A permission-prompt tool that is missing, or a host that never answers (added 2026-11, deepening)**

- *How to spot it:* exit code 1 with `MCP tool ... not found` on the first tool call; or a run that hangs.
- *How to fix it:* check `claude mcp list` and the `mcp__<server>__<tool>` name, raise `MCP_TIMEOUT` if needed, and add `--permission-prompts none` so unanswered requests are denied. ([errors](https://code.claude.com/docs/en/errors.md), [headless](https://code.claude.com/docs/en/headless))
- *Another way it goes wrong:* the tool answers, but every call is denied with `Permission prompt tool returned an invalid result. Expected a single text block param with type="text" and a string text value.` The cause is usually `structuredContent` added by your MCP library, or text that is not the documented JSON. Fix it by registering the tool with `structured_output=False` (or the equivalent in section 3.15) and returning a single JSON string. ([errors](https://code.claude.com/docs/en/errors.md#permission-prompt-tool-returned-an-invalid-result))

**29. Piping untrusted text straight in, with network open (added 2026-11, deepening)**

- *How to spot it:* a job reads issue bodies or web pages and has both secrets and open network.
- *How to fix it:* remove one leg: private data, untrusted text or egress. Prefer removing egress. Use a container and a proxy allowlist. ([security](https://code.claude.com/docs/en/security), [secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**30. Mounting credentials into the container (added 2026-11, deepening)**

- *How to spot it:* `~/.ssh`, `~/.aws` or `~/.config` appear in `-v` lines, or a `.env` sits in the mounted code.
- *How to fix it:* mount only the needed directories, read-only, and inject credentials through a proxy. ([secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**31. Telemetry that never arrives from short or killed runs (added 2026-11, deepening)**

- *How to spot it:* no metrics for jobs that last seconds, or none after a SIGTERM.
- *How to fix it:* set the export intervals to 1000, let the process exit cleanly, and set `CLAUDE_CODE_OTEL_DIAG_STDERR=1` to see export errors. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

**32. Starting many jobs with no rate plan (added 2026-11, deepening)**

- *How to spot it:* `rate_limit` or `overloaded` retries in the stream, `You've hit your session limit` messages, other teams' apps throttled.
- *How to fix it:* cap parallel jobs, use a separate workspace with a lower rate limit, and use smaller batches for subagent fan-out. ([costs](https://code.claude.com/docs/en/costs.md), [hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

**33. An open GitHub trigger on a public repository (added 2026-11, deepening)**

- *How to spot it:* strangers' pull requests start paid sessions.
- *How to fix it:* add filters (author, label, Is draft) and use the trigger only on repositories you trust. (Filter advice is this lesson's.) ([routines](https://code.claude.com/docs/en/routines.md))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A scripted run exits with code 0 and its subtype is `success`. Give two different ways the run can still have failed to produce usable data. For each, name the field you would check and say why the exit code alone did not catch it.
2. In an interactive session, a tool call that needs approval shows you a prompt. What happens to the same call in a `claude -p` run on v2.1.302 or later with no permission mode set? Name two ways to let a needed call through, and explain why `--allowedTools "Read"` does not stop Claude from trying other tools.
3. You must run a nightly report job on a build machine. Would you use `--bare`? Say what you gain, what stops loading, and what changes about how the run signs in. Then name the two limits you would set and what the result looks like when each one is hit.
4. (Added 2026-11) A cloud scheduled task's History row says Succeeded, but the morning report is empty. Explain why that can happen, where you would look, and what separate check you would build so you find out without opening every run.
5. (Added 2026-11) Your teammate wants a nightly job that migrates files and pushes to `main`, started with `/loop` in a terminal. Name three things wrong with this plan. Then answer the five "before it goes unattended" questions for a safer design.
6. (Added 2026-11, deepening) A job reads GitHub issue bodies and has an API key and open network. Explain the risk, name the three legs, and describe two controls (one on the filesystem or credentials, one on egress) that you would add. Say what each control cannot stop.
7. (Added 2026-11, deepening) Your script uses `--mcp-config` and exits 0, but a tool never ran. Explain why the run did not fail, which event and key you would read, and which two flags make the run use only the servers you name.
8. (Added 2026-11, deepening) You must run 20 `claude -p` jobs a night and know when one went wrong or too costly. Describe how you would cap concurrency, what telemetry you would switch on and why short runs may lose it, where you would get the cost number for a single run versus the whole fleet versus billing, and what you would alert on.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Run Claude Code programmatically (headless) — https://code.claude.com/docs/en/headless
- CLI reference — https://code.claude.com/docs/en/cli-reference
- Get structured output from agents — https://code.claude.com/docs/en/agent-sdk/structured-outputs
- How the agent loop works — https://code.claude.com/docs/en/agent-sdk/agent-loop
- Permission modes — https://code.claude.com/docs/en/permission-modes (only the first part of this page was read)
- Track cost and usage — https://code.claude.com/docs/en/agent-sdk/cost-tracking
- Authentication — https://code.claude.com/docs/en/authentication
- Setup — https://code.claude.com/docs/en/setup
- npm registry entry for the latest Claude Code version — https://registry.npmjs.org/@anthropic-ai/claude-code/latest

Added 2026-11 (scheduled and unattended runs), all from this topic's `resources.md`:

- Automate work with scheduled tasks (cloud) — https://code.claude.com/docs/en/routines.md (the GitHub-trigger section was read on 2026-11-27; see section 3.19)
- Run prompts on a schedule (`/loop`, cron tools) — https://code.claude.com/docs/en/scheduled-tasks.md
- Best practices — https://code.claude.com/docs/en/best-practices
- Claude Code GitHub Actions — https://code.claude.com/docs/en/github-actions
- Schedule recurring tasks in Claude Code Desktop — https://code.claude.com/docs/en/desktop-scheduled-tasks
- Permission modes (auto mode section) — https://code.claude.com/docs/en/permission-modes

Added 2026-11 (deepening), all from this topic's `resources.md`:

- Securely deploying AI agents — https://code.claude.com/docs/en/agent-sdk/secure-deployment
- Security — https://code.claude.com/docs/en/security
- Monitoring (OpenTelemetry) — https://code.claude.com/docs/en/monitoring-usage (first 100,000 characters read)
- Observability with OpenTelemetry (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/observability
- Hosting the Agent SDK — https://code.claude.com/docs/en/agent-sdk/hosting
- Manage costs effectively — https://code.claude.com/docs/en/costs.md
- Handle approvals and user input — https://code.claude.com/docs/en/agent-sdk/user-input
- Send messages to a running agent (streaming input) — https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode
- Agent SDK TypeScript reference (result message) — https://code.claude.com/docs/en/agent-sdk/typescript (characters 60,000 to 160,000 only)
- Errors — https://code.claude.com/docs/en/errors.md (only parts read)
- Errors, permission prompt tool contract — https://code.claude.com/docs/en/errors.md#permission-prompt-tool-returned-an-invalid-result (read 2026-12-01)
- Errors, invalid `--agents` configuration — https://code.claude.com/docs/en/errors.md#invalid-agents-configuration (read 2026-12-01)
- Sub-agents, `--agents` JSON fields — https://code.claude.com/docs/en/sub-agents.md#choose-the-subagent-scope (characters 0 to 100,000 of 114,123 read 2026-12-01)
- Docs-gap issue on stream-json stdin — https://github.com/anthropics/claude-code/issues/44911

**Not verified, deepening (added 2026-11, deepening)**

- The line shape the CLI expects on stdin for `--input-format stream-json` (section 3.12).
- What `--verbose` changes for plain `--output-format json`.
- Whether the object printed by plain `--output-format json` equals the stream result message.
- (Closed 2026-12-01) The `--permission-prompt-tool` return contract and the `--agents` field list and validation rules are now in sections 3.15 and 3.13. Still unverified there: the argument names Claude Code passes to a permission tool, the `mcp.json` layout, the import path for the Python MCP library (section 5, Part 7b), the one-line meaning of each `--agents` field, and the mcp.md section on raising a tool's output limit.
- Any official guidance on OS cron or launchd, alert thresholds, or a cap on parallel `claude -p` jobs.
- The numeric hourly caps for GitHub-trigger events.
- The Python stream reader in section 5, Part 6, including the key names for `system/init`.

**Not verified — check in the lab before relying on it**

- The example code was adapted from the docs and has not been run.
- The full set of keys in the JSON printed by `claude -p --output-format json`. The headless page names only `result`, `session_id`, `total_cost_usd`, `structured_output` and "metadata". `subtype`, `is_error`, `stop_reason`, `num_turns` and `permission_denials`: confirmed for the stream-json result message (section 3.12); still unconfirmed for the single object printed by plain `--output-format json`. Print one real result and read the keys.
- The exact exit code for each failure type. Only "non-zero" and 143 (SIGTERM) are stated.
- The exact message printed when authentication is missing in `-p` mode.
- Whether the Read tool needs an allow rule at all in a scripted run, and how `dontAsk` treats the `StructuredOutput` tool. The example adds `--allowedTools "Read"` to be safe. If the run ends without `structured_output` under `dontAsk`, remove that flag and compare.
- The Python standard-library code in section 5, Part 2 (`subprocess.run`, `sys.exit`, `json.loads`). It is ordinary Python, but resources.md has no reference code for it.
- The price of a run. No price was verified, so the `0.50` budget in the examples is a placeholder.
- The last part of the permission-modes page was not read. It may hold details this lesson does not mention.

**Not verified, scheduled-run addition (added 2026-11)**

- The Python verifier (Part 3), the OS cron design (Part 5) and the heartbeat idea are this lesson's own glue and advice. resources.md has no reference code for them.
- Whether `claude -p` run from OS cron or launchd behaves differently (environment, keychain, working directory). Not found in the docs opened.
- Whether `/schedule` runs can give an exit code or machine-readable result. The docs describe only History status and the transcript.
- (Closed 2026-11-27) The routines page's GitHub-trigger section was read later. Events and filters are in section 3.19. The hourly caps were still not found.
- Versions were not re-checked on 2026-11-26. The npm figure 2.1.332 (checked 2026-11-25) stands.
- The Anthropic Academy lessons named in the gap analysis were not opened.
- The Desktop task file fields beyond `name` and `description` were not checked.
