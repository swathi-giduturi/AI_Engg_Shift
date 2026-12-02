# 4.4 Hooks

**Outcome:** you can write hooks that block a risky action, log every tool call and run a check after an edit.

**Maturity:** command hooks on `PreToolUse`, `PostToolUse` and `Stop` are **Established**: the concepts (JSON on stdin, exit codes) are documented and stable. Prompt hooks, http hooks and many newer events are **Emerging**: new events are still being added and some need a minimum Claude Code version. Hooks of `type: "agent"` are **Experimental**: the guide says they are "experimental and may change". The core of this lesson (sections 3.1 to 3.10 and section 5 Parts 1 to 4) is the Established part. The deepening sections (marked "added 2026-11, deepening") also cover newer features. Rate those **Emerging**: `updatedInput`, `async` and `asyncRewake`, `onFailure`, exec form (`args`), the `prompt`, `http` and `mcp_tool` handlers, and many of the 34 events. They are recent additions and some carry a minimum version. This rating comes from the brief's reading of the pages in section 10. ([guide](https://code.claude.com/docs/en/hooks-guide), [reference](https://code.claude.com/docs/en/hooks))

**Version note (added 2026-11, deepening):** the docs show no single "current version". Run `claude --version`. Gates seen: `onFailure` v2.1.295+ (`mcp_tool`: v2.1.328+), multi-line async JSON v2.1.295+, skill-hook limits v2.1.304+, per-hook timing in the debug log v2.1.296+, `scratchpad_dir` v2.1.257+. Latest version: not verified. ([reference](https://code.claude.com/docs/en/hooks))

**Cost note:** hooks need no extra account and add no cost of their own. You still use Claude Code to see them fire, and that uses your normal Claude Code quota or credits. ([guide](https://code.claude.com/docs/en/hooks-guide))

---

## 1. Why this matters

**In the job description**

- **R2** — "Build custom tools, subagents, skills, slash commands, hooks, and MCP (Model Context Protocol) servers that connect agents to internal systems, APIs, and data sources." Hooks are named in this line. This lesson is where you learn to write them.
- **R5** — "Implement guardrails: permission models, sandboxing, human-in-the-loop approvals, audit logging, and least-privilege tool access." A hook that blocks a command is a guardrail. A hook that logs every tool call is the first step towards an audit log.

**In real systems**

A model chooses what to do next. Most of the time it chooses well. But "most of the time" is not good enough for a rule such as "never delete this folder" or "always format a file after editing it".

Hooks solve this. A hook is a command that Claude Code itself runs at a fixed point. The model does not decide whether it runs. The docs describe the benefit as deterministic control: "certain actions always happen rather than relying on the LLM to choose to run them". ([guide](https://code.claude.com/docs/en/hooks-guide))

Later topics build on this one: 6.2 (hooks inside an SDK agent), 10.6 (human approval gates), and Project 2 (14.2), which must be "guarded by hooks and approvals".

---

## 2. Prerequisites

You need two earlier topics.

- **3.4 Settings, permission modes and permission rules.** You must know where `.claude/settings.json` and `~/.claude/settings.json` live, that they are strict JSON, and how `allow`, `ask` and `deny` rules work. Hooks are configured in the same settings files.
- **1.3 JSON and JSON schemas.** You must be able to read and write a nested JSON object. A hook receives its input as JSON and can reply with JSON.

Through 3.4 you also have 3.1 and 3.2: you can start a Claude Code session, and you know that Claude Code works by making **tool calls** (for example `Bash`, `Edit`, `Write`).

**Shell basics this lesson uses.** The examples are short Bash scripts. The four terms below are the content team's own plain-English definitions. They are general shell background, not statements from the hooks docs.

| Term | Meaning |
|---|---|
| **stdin** (standard input) | The channel a program reads its input from. |
| **stdout** (standard output) | The channel a program writes its normal output to. |
| **stderr** (standard error) | A second output channel, meant for error messages. |
| **exit code** | A number a program hands back when it ends. `0` means success. Anything else means some kind of failure. |

You also need the `jq` program, which the Bash examples use to read JSON. Install it with `brew install jq` on macOS or `apt-get install jq` on Debian or Ubuntu. If you cannot install it, the docs say a Python or Node script that parses the JSON is an acceptable alternative. ([guide](https://code.claude.com/docs/en/hooks-guide))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What a hook is

A **hook** is a user-defined shell command that Claude Code runs at a set point in its lifecycle. ([guide](https://code.claude.com/docs/en/hooks-guide))

"Lifecycle" means the sequence of things that happen in a session: the session starts, you submit a prompt, Claude calls a tool, the tool finishes, Claude stops responding.

The key idea: **Claude Code runs the hook, not the model.** An instruction in `CLAUDE.md` asks the model to behave a certain way. A hook makes something happen every time. A short way to remember it, from the content team: *hooks enforce, CLAUDE.md asks*.

### 3.2 Hook events

A **hook event** is one named point in the lifecycle where hooks can run. These are the ones this lesson uses or mentions. ([reference](https://code.claude.com/docs/en/hooks))

| Event | When it fires |
|---|---|
| `PreToolUse` | Before a tool call executes. It can block the call. |
| `PostToolUse` | After a tool call succeeds. |
| `PostToolUseFailure` | After a tool call fails. |
| `Stop` | When Claude finishes responding. |
| `UserPromptSubmit` | When you submit a prompt, before Claude processes it. |
| `SessionStart` | When a session begins or resumes. |
| `Notification` | When Claude Code sends a notification. |
| `PermissionRequest` | When a tool call needs a permission decision. |

Many more events exist, for example `SubagentStart`, `SubagentStop`, `PreCompact`, `SessionEnd` and `FileChanged`. The full list is in the reference and is covered in 3.2b. ([guide](https://code.claude.com/docs/en/hooks-guide))

The three outcomes of this lesson map to two events:

- Block a risky action: `PreToolUse`.
- Log every tool call: `PreToolUse`.
- Run a check after an edit: `PostToolUse`.

### 3.2b The full event list and what exit 2 does on each (added 2026-11, deepening)

The reference lists **34 hook events**. The earlier table had 8. Here is the whole list, with what each event's matcher filters on. A matcher on an event with no matcher support is silently ignored. ([reference](https://code.claude.com/docs/en/hooks))

| Event | Fires when | Matcher filters on |
|---|---|---|
| `SessionStart` | session starts or resumes | `startup`, `resume`, `clear`, `compact`, `fork` |
| `Setup` | start with `--init-only`, or `--init` / `--maintenance` in `-p` mode | `init`, `maintenance` |
| `UserPromptSubmit` | prompt submitted | none |
| `UserPromptExpansion` | a typed command expands into a prompt | command name |
| `PreSkillShellCommand` | before a skill's injected shell command runs | `Bash`, `PowerShell` |
| `PreToolUse` | before a tool call | tool name |
| `PermissionRequest` | a permission dialog is about to appear | tool name |
| `PermissionDenied` | auto mode denies a tool call | tool name |
| `PostToolUse` | after a tool call succeeds | tool name |
| `PostToolUseFailure` | after a tool call fails | tool name |
| `PostToolBatch` | after a batch of parallel tool calls resolves, before the next model call | none |
| `Notification` | Claude Code sends a notification | notification type |
| `MessageDisplay` | while assistant text is displayed | none |
| `SubagentStart`, `SubagentStop` | a subagent is spawned / finishes | agent type |
| `TaskCreated`, `TaskCompleted` | a task is created with `TaskCreate` / marked completed | none |
| `Stop` | Claude finishes responding | none |
| `StopFailure` | the turn ends because of an API error | error type |
| `TeammateIdle` | an agent-team teammate is about to go idle | none |
| `InstructionsLoaded` | a CLAUDE.md or `.claude/rules/*.md` file is loaded | load reason |
| `ConfigChange` | a config file changes mid-session | config source |
| `CwdChanged` | the working directory changes | none |
| `DirectoryAdded` | `/add-dir` or `register_repo_root` | `slash_command`, `register_repo_root` |
| `FileChanged` | a watched file changes on disk | literal filenames |
| `WorktreeCreate`, `WorktreeRemove` | a worktree is created / removed | none |
| `PreCompact`, `PostCompact` | before / after context compaction | `manual`, `auto` |
| `PreModelSwitch`, `PostModelSwitch` | before / after a model switch | model name |
| `Elicitation`, `ElicitationResult` | an MCP server asks the user for input / the user responded | MCP server name |
| `SessionEnd` | the session ends | `clear`, `resume`, `logout`, `prompt_input_exit`, `other` |

Not every event can block. This is the "exit code 2 behavior per event" table from the reference, grouped. ([reference](https://code.claude.com/docs/en/hooks))

**Exit 2 CAN block or stop something on:**

| Event | What exit 2 does |
|---|---|
| `PreToolUse` | blocks the tool call |
| `UserPromptSubmit` | blocks the prompt |
| `UserPromptExpansion` | blocks the expansion |
| `PreSkillShellCommand` | blocks the command; the skill loads without its output |
| `Stop` | prevents Claude from stopping; the conversation continues |
| `SubagentStop` | prevents the subagent from stopping |
| `TeammateIdle` | the teammate keeps working |
| `TaskCreated` | rolls back the creation |
| `TaskCompleted` | prevents completion |
| `ConfigChange` | blocks the change (except `policy_settings`) |
| `PostToolBatch` | stops the agentic loop before the next model call |
| `PreCompact` | blocks compaction |
| `PreModelSwitch` | blocks the switch; stderr goes to the user |
| `Elicitation` / `ElicitationResult` | declines the request / the response becomes a decline |
| `WorktreeCreate` / `WorktreeRemove` | any non-zero exit fails the operation |

**Exit 2 CANNOT block on:**

| Event | What happens instead |
|---|---|
| `PermissionRequest` | exit 2 is not read as a decision; use the `decision` object (see 3.9c) |
| `PostToolUse`, `PostToolUseFailure` | stderr is shown to Claude; the tool already ran or failed |
| `PermissionDenied`, `Notification`, `Setup`, `InstructionsLoaded` | ignored |
| `StopFailure` | ignored (except `terminalSequence`) |
| `SessionStart`, `SubagentStart`, `SessionEnd`, `CwdChanged`, `FileChanged`, `PostCompact`, `PostModelSwitch` | stderr is shown to the user only |
| `DirectoryAdded` | stderr goes to the debug log |
| `MessageDisplay` | the original text is shown |

On `SessionStart`, `SubagentStart` and `PostModelSwitch`, the stderr appears as a `<hook name> hook error` notice and Claude does not see it. ([reference](https://code.claude.com/docs/en/hooks))

**Exit 2 combined with JSON.** Exit 2 still blocks with most JSON. On `PreToolUse` the call stays blocked even if the JSON says `"allow"` or `continue: false`. JSON that fails schema validation still blocks, with stderr as the reason. On `Stop` and `SubagentStop`, `continue: false` wins over exit 2 and ends the turn. Even so, keep to one approach per hook. The reference does not say whether the same holds on every other event beyond these cases. ([reference](https://code.claude.com/docs/en/hooks))

### 3.3 The three levels of configuration

Hooks live in a settings file under the top-level key `hooks`. The configuration has three nesting levels. ([reference](https://code.claude.com/docs/en/hooks))

1. The **hook event**: when to run (for example `PreToolUse`).
2. The **matcher group**: which tool calls to run for (for example only `Bash`).
3. The **hook handler**: what to run (for example a script).

Here is the smallest useful shape:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-rm-rf.sh" }
        ]
      }
    ]
  }
}
```

Learning prototype. Adapted from the guide's registration example: the matcher was changed from `Edit|Write` to `Bash` and the script name was changed. Source: [guide](https://code.claude.com/docs/en/hooks-guide)

Not run by the content team — you will run and verify it in the lab.

Read it from the outside in: under `hooks`, for the event `PreToolUse`, there is one matcher group. It matches the `Bash` tool. It has one handler, of type `command`, which runs a script.

### 3.4 Where hooks can be configured

The same settings files you met in 3.4 hold hooks. ([reference](https://code.claude.com/docs/en/hooks))

| Location | Scope |
|---|---|
| `~/.claude/settings.json` | All your projects. Not shareable. |
| `.claude/settings.json` | One project. Can be committed. |
| `.claude/settings.local.json` | One project. Gitignored. |
| Managed policy settings | Organisation-wide. |

Hooks can also come from a plugin's `hooks/hooks.json`, from skill frontmatter and from subagent frontmatter. Hook entries **merge** across levels: a project hook does not replace a user hook, both apply. ([reference](https://code.claude.com/docs/en/hooks))

### 3.5 Matchers

A **matcher** is a filter. For `PreToolUse` and `PostToolUse` it filters on the tool name. The rules are: ([reference](https://code.claude.com/docs/en/hooks), [guide](https://code.claude.com/docs/en/hooks-guide))

- `"*"`, `""` or no `matcher` key at all: match everything.
- Only letters, digits, `_`, `-`, spaces, `,` and `|`: an exact name, or a list of names. `Bash` matches the Bash tool. `Edit|Write` matches either.
- Any other character: the matcher becomes a JavaScript **regex** (a text pattern), and it is unanchored, meaning it can match anywhere in the name. Example: `mcp__memory__.*`.
- Matchers are case-sensitive. `bash` does not match `Bash`.

Tools from MCP servers (module 5) are named `mcp__<server>__<tool>`, so you match a whole server with a regex such as `mcp__github__.*`. ([guide](https://code.claude.com/docs/en/hooks-guide))

Some events have no matcher support and always fire. `Stop` and `UserPromptSubmit` are two of them. ([guide](https://code.claude.com/docs/en/hooks-guide))

**Matching MCP tools in practice (added 2026-11, deepening).** MCP tool names look like `mcp__github__search_repositories` or `mcp__filesystem__read_file`. A server bundled in a plugin is named `mcp__plugin_<plugin>_<server>__<tool>`, for example `mcp__plugin_my-plugin_db__query`. Because `_` is allowed but `.` and `*` are not in the plain-name set, these patterns become regexes: `mcp__github__.*` matches one server, and `mcp__.*__write.*` matches write-style tools across servers. The guide's logging example prints to stderr: `echo "GitHub tool called: $(jq -r '.tool_name')" >&2`. The permission system accepts `mcp__*` in `permissions.deny` as well. ([guide](https://code.claude.com/docs/en/hooks-guide), [permissions](https://code.claude.com/docs/en/permissions)) The reference's own "Match MCP tools" section was not located by the brief; these facts come from the guide and the permissions page.

### 3.6 Handlers

A **hook handler** is the thing that runs. Its `type` field says what kind it is. ([guide](https://code.claude.com/docs/en/hooks-guide))

| `type` | What it does | Maturity |
|---|---|---|
| `"command"` | Runs a shell command. | Established |
| `"http"` | Sends the event data to a URL with a POST request. | Emerging |
| `"mcp_tool"` | Calls an MCP tool. | Emerging |
| `"prompt"` | Makes a single-turn check with a model. | Emerging |
| `"agent"` | Makes a multi-turn check with tool access. | Experimental |

The worked examples in section 5 use `"command"`. The other four types are explained in 3.6b.

Two optional handler fields are worth knowing now. `timeout` is in seconds; the default for a command hook is 600. `statusMessage` sets the text shown on the spinner while the hook runs. ([reference](https://code.claude.com/docs/en/hooks)) Defaults for other types: 30 for `prompt`, 60 for `agent`. The 600 is lowered to 30 for command, http and mcp_tool hooks on `UserPromptSubmit`, `PreModelSwitch` and `PostModelSwitch`, and to 10 on `MessageDisplay`. `SessionEnd` hooks share a 1.5-second budget, raised to match a longer per-hook `timeout` (up to 60 s). ([reference](https://code.claude.com/docs/en/hooks))

### 3.6b Handler types in depth (added 2026-11, deepening)

**Exec form versus shell form.** A command hook has two ways to run. ([reference](https://code.claude.com/docs/en/hooks))

- *Shell form* (no `args`): the `command` string goes to `sh -c` on macOS and Linux, or to Git Bash or PowerShell on Windows. Use it when you need pipes or `&&`.
- *Exec form* (`args` set): `command` is looked up on PATH and started directly, with `args` as the argument list. There is no shell and no quoting, so apostrophes, `$` and backticks pass through unchanged. The `shell` field (`"bash"` or `"powershell"`) is ignored when `args` is set.

```json
{ "type": "command", "command": "node", "args": ["${CLAUDE_PLUGIN_ROOT}/scripts/format.js", "--fix"] }
```

Learning prototype. Copied from the reference. Source: [reference](https://code.claude.com/docs/en/hooks)

Not run by the content team — you will run and verify it in the lab.

**`async` and `asyncRewake` (command hooks only).** ([reference](https://code.claude.com/docs/en/hooks))

- `"async": true` runs the hook in the background without blocking. An async hook cannot block or control Claude: `decision`, `permissionDecision` and `continue` have no effect. `timeout` is not enforced on it. When it exits, `additionalContext` and `systemMessage` from its JSON are delivered on the next conversation turn. Print the JSON alone on stdout, or alone on one line (`jq -c`); multi-line JSON needs v2.1.295+. In `-p` mode, running async hooks are killed at teardown with outcome `cancelled`. Completion notices are hidden unless you press `Ctrl+O` or use `--verbose`.
- `"asyncRewake": true` also runs in the background but wakes Claude when the hook exits with code 2. Stderr (or stdout if stderr is empty) is shown to Claude as a system reminder, so Claude can react to a failure in a long background job. `timeout` is still enforced.

```json
{ "hooks": { "PostToolUse": [ { "matcher": "Write",
  "hooks": [ { "type": "command", "command": "/path/to/run-tests.sh", "async": true } ] } ] } }
```

Learning prototype. Copied from the guide (layout condensed). Source: [guide](https://code.claude.com/docs/en/hooks-guide)

Not run by the content team — you will run and verify it in the lab.

**`prompt` handlers.** A single-turn question to a model instead of a script. Fields: `prompt` (use `$ARGUMENTS` to insert the hook input JSON; write `\$1.00` for a literal dollar) and optional `model` (default: the model Claude Code uses for background functionality). The model must answer `{"ok": true | false, "reason": "...", "impossible": true | false}`. What `ok: false` does depends on the event. ([guide](https://code.claude.com/docs/en/hooks-guide))

| Event | Effect of `ok: false` |
|---|---|
| `Stop`, `SubagentStop` | `reason` is fed back so Claude keeps working; if `impossible: true` the stop is allowed |
| `PreToolUse` | denies the call; by default ends the turn with a warning line; with `continueOnBlock: true` the reason goes to Claude as the tool error |
| `PostToolUse` | ends the turn by default; with `continueOnBlock: true` the reason is fed back |
| `PostToolBatch`, `UserPromptSubmit`, `UserPromptExpansion` | end the turn with a warning line |

```json
{ "hooks": { "Stop": [ { "hooks": [ { "type": "prompt",
  "prompt": "Check if all tasks are complete. If not, respond with {\"ok\": false, \"reason\": \"what remains to be done\"}." } ] } ] } }
```

Learning prototype. Copied from the guide (layout condensed). Source: [guide](https://code.claude.com/docs/en/hooks-guide)

Not run by the content team — you will run and verify it in the lab.

A prompt hook uses a model, so it costs normal Claude Code usage and is not deterministic the way a script is. ([reference](https://code.claude.com/docs/en/hooks) for usage; the non-determinism remark is the content team's judgement.)

**`agent` handlers (Experimental).** They start a subagent with tools (Read, Grep, Glob and so on) for up to 50 turns and return `{"ok": true/false}`. Default timeout 60 s. There is no `impossible` and no `continueOnBlock` field. On `ok: false` they behave like a prompt hook with `continueOnBlock: true`. The guide marks them experimental and says to prefer command hooks in production. ([guide](https://code.claude.com/docs/en/hooks-guide), [reference](https://code.claude.com/docs/en/hooks))

**`http` handlers.** The event JSON is sent as a POST body to a URL, and the endpoint returns the same JSON format a command hook would print. Fields: `url` (required), `headers`, `allowedEnvVars` and `onFailure`. Header values may use `$VAR` or `${VAR}`, but only variables listed in `allowedEnvVars` resolve; others become empty strings. A 2xx response can carry `hookSpecificOutput` to block. Any other status, or a failed request, is a non-blocking error unless `onFailure: "block"`. ([guide](https://code.claude.com/docs/en/hooks-guide), [reference](https://code.claude.com/docs/en/hooks))

Configuration example (added 2026-11, deepening). The guide describes an http hook that posts every `PostToolUse` event to `http://localhost:8080/hooks/tool-use` with a Bearer header. The brief records the fields and the URL but not the guide's exact JSON, so this block is the content team's assembly from those facts, not a verbatim copy.

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "hooks": [
          {
            "type": "http",
            "url": "http://localhost:8080/hooks/tool-use",
            "headers": { "Authorization": "Bearer $MY_TOKEN" },
            "allowedEnvVars": ["MY_TOKEN"]
          }
        ]
      }
    ]
  }
}
```

Learning prototype. Assembled from the guide's described example and the reference's field list. Sources: [guide](https://code.claude.com/docs/en/hooks-guide), [reference](https://code.claude.com/docs/en/hooks)

Not run by the content team — you will run and verify it in the lab.

- `url` is required. Something must be listening there, or the request fails and the call proceeds (non-blocking) unless `onFailure: "block"`.
- `headers` values may use `$MY_TOKEN` or `${MY_TOKEN}`. Export `MY_TOKEN` in the shell that starts Claude Code.
- **Failure mode:** only variables listed in `allowedEnvVars` resolve. A variable not listed becomes an empty string, so the header goes out as `Bearer ` with no token, and the endpoint will probably answer 401. That is a non-2xx, so it is a non-blocking error and the tool call still goes ahead. Spot it by a `hook error` notice and an endpoint that logs a missing token; fix it by adding the name to `allowedEnvVars`. ([guide](https://code.claude.com/docs/en/hooks-guide), [reference](https://code.claude.com/docs/en/hooks)) The 401 and "no token" symptoms are the content team's inference from the empty-string rule.

**`mcp_tool` handlers.** Fields: `server` (a configured MCP server; for a plugin server write `plugin:<plugin-name>:<server-name>`), `tool`, optional `input` (strings may use `${path}` substitution from the hook JSON, such as `"${tool_input.file_path}"`) and `onFailure`. The tool's text output is treated like command stdout. ([reference](https://code.claude.com/docs/en/hooks))

**`onFailure` (fail open or fail closed).** By default a hook that fails to start, exits with a code other than 0 or 2, times out, returns HTTP non-2xx, or prints unparseable or invalid JSON lets the action proceed. So a policy hook with a wrong script path lets everything through. Set `"onFailure": "block"` and the failure acts like exit 2 on that event (on `PermissionRequest` it denies). Needs v2.1.295+ for command and http, v2.1.328+ for `mcp_tool`. It has no effect on `Stop`, `SubagentStop`, `TaskCompleted`, `TeammateIdle`, or on `async` and `asyncRewake` hooks. A plain-text stdout is not a failure. On `PreToolUse`, a timed-out hook does not block unless `onFailure: "block"`. ([reference](https://code.claude.com/docs/en/hooks))

```json
{ "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-rm-rf.sh", "onFailure": "block" }
```

Learning prototype. The `onFailure` field is from the reference; this line is the content team's combination of it with the lesson's script. Source: [reference](https://code.claude.com/docs/en/hooks)

Not run by the content team — you will run and verify it in the lab.

### 3.7 What a hook receives: JSON on stdin

A command hook receives the event's data as JSON on its stdin. ([reference](https://code.claude.com/docs/en/hooks))

Every event includes common fields such as `session_id`, `transcript_path`, `cwd`, `permission_mode` and `hook_event_name`. `PreToolUse` adds `tool_name`, `tool_input` and `tool_use_id`. ([reference](https://code.claude.com/docs/en/hooks))

What is inside `tool_input` depends on the tool:

- For `Bash`, `tool_input.command` holds the shell command Claude wants to run.
- For `Edit` and `Write`, the guide's scripts read `tool_input.file_path`.

`PostToolUse` also adds `tool_response`, which is the tool's result, and an optional `duration_ms`. ([reference](https://code.claude.com/docs/en/hooks))

Here is an illustration of a `PreToolUse` input. The field names come from the reference. The values are made up by the content team, and the real input has more fields.

```json
{
  "session_id": "abc123",
  "cwd": "/home/you/project",
  "permission_mode": "default",
  "hook_event_name": "PreToolUse",
  "tool_name": "Bash",
  "tool_input": { "command": "rm -rf build" },
  "tool_use_id": "toolu_01"
}
```

Illustration only, not a script and not copied from the docs. Field names from: [reference](https://code.claude.com/docs/en/hooks)

Not run by the content team — you will run and verify it in the lab.

### 3.8 How a hook answers: the exit code

The simplest way for a hook to answer is its exit code. There are three cases. Learn this table by heart. ([reference](https://code.claude.com/docs/en/hooks), [guide](https://code.claude.com/docs/en/hooks-guide))

| Exit code | Name | What happens |
|---|---|---|
| `0` | Success | The action goes ahead. Stdout is parsed as JSON if it is a single JSON object, otherwise treated as plain text. |
| `2` | Blocking error | On an event that can block, the action stops. Stderr is the reason. |
| Anything else, including `1` | Non-blocking error | The action **still goes ahead**. A `<hook name> hook error` notice appears. |

Three details matter a great deal.

- **Exit 0 on `PreToolUse` does not approve the call.** It means "no decision from me". The call still goes through the normal permission flow from 3.4. ([guide](https://code.claude.com/docs/en/hooks-guide))
- **Exit 2 on `PreToolUse` blocks the tool call**, and Claude receives your stderr message as feedback. So Claude reads what you write there. ([reference](https://code.claude.com/docs/en/hooks))
- **Exit 1 is not a block.** This surprises people, because in most programs 1 means "failed". Here the action proceeds. For a policy, use `exit 2`. ([guide](https://code.claude.com/docs/en/hooks-guide))

What exit 2 does depends on the event. On `UserPromptSubmit` it rejects the prompt. On `PostToolUse` the tool has already run, so nothing can be stopped; stderr is shown to Claude instead. ([reference](https://code.claude.com/docs/en/hooks))

### 3.9 The other way to answer: JSON output

Instead of exit 2, a hook can exit 0 and print one JSON object on stdout. For `PreToolUse` the shape is: ([guide](https://code.claude.com/docs/en/hooks-guide))

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "Use the cleanup script instead of rm -rf."
  }
}
```

Output shape copied from the guide; the reason text is ours. Learning prototype. Source: [guide](https://code.claude.com/docs/en/hooks-guide)

Not run by the content team — you will run and verify it in the lab.

`permissionDecision` can be: ([guide](https://code.claude.com/docs/en/hooks-guide))

| Value | Effect |
|---|---|
| `"deny"` | Cancels the call and feeds the reason to Claude. |
| `"ask"` | Shows the user the normal permission prompt. |
| `"allow"` | Skips the interactive prompt. Deny and ask rules from settings still apply. |
| `"defer"` | Only with `-p` (scripted runs, topic 3.5). Ends the turn with the tool call preserved. |

**Choose one approach per hook**: exit 2 with stderr, or exit 0 with JSON. Do not mix them. ([guide](https://code.claude.com/docs/en/hooks-guide))

Other events use other JSON shapes. `PostToolUse` and `Stop` use a top-level `decision: "block"` plus `reason`. For `PostToolUse`, that adds the reason next to the tool result; Claude still sees the original output. A field called `additionalContext` adds a string to Claude's context, and it must sit inside `hookSpecificOutput`. ([reference](https://code.claude.com/docs/en/hooks), [guide](https://code.claude.com/docs/en/hooks-guide))

### 3.9b Rewriting input, and the universal JSON fields (added 2026-11, deepening)

**`updatedInput` rewrites a tool call before it runs.** A `PreToolUse` hook can change the tool's input instead of blocking. The decision output lives in `hookSpecificOutput`, not at the top level. `updatedInput` "Replaces the entire input object, so include unchanged fields alongside modified ones." ([reference](https://code.claude.com/docs/en/hooks))

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "allow",
    "permissionDecisionReason": "My reason here",
    "updatedInput": { "field_to_modify": "new value" },
    "additionalContext": "Current environment: production. Proceed with caution."
  }
}
```

Learning prototype. Copied from the reference. Source: [reference](https://code.claude.com/docs/en/hooks)

Not run by the content team — you will run and verify it in the lab.

Rules to remember: ([reference](https://code.claude.com/docs/en/hooks), [guide](https://code.claude.com/docs/en/hooks-guide), [permissions](https://code.claude.com/docs/en/permissions))

- Pair it with `"allow"` to auto-approve the rewritten call, or with `"ask"` to show the user the changed input. With `"defer"` it is ignored. With no `permissionDecision` at all, auto mode can deny the changed call.
- For a Bash matcher, replace `field_to_modify` with `command`. (Content team's reading of the example; the Bash input shape is in the table below.)
- **Failure mode:** if several `PreToolUse` hooks return `updatedInput` for the same tool, "Claude Code doesn't merge the rewrites or guarantee which rewrite the tool runs with". Use one rewriting hook per tool.
- In plan mode, apart from `ExitPlanMode`, a hook `"allow"` has no effect on a file edit or other non-read-only call, but Claude Code still applies any `updatedInput`.
- `AskUserQuestion` and `ExitPlanMode` need user interaction. In `-p` mode, `"allow"` alone is not enough; it must come with `updatedInput` holding the answer. An MCP tool whose server sets `_meta["anthropic/requiresUserInteraction"]` cannot have its prompt skipped by a hook `"allow"` at all.

**Shapes of `tool_input`.** ([reference](https://code.claude.com/docs/en/hooks))

| Tool | Fields |
|---|---|
| `Bash` | `command` (string); optional `timeout` in ms (values above the maximum are reduced); the reference example also shows `description` and `run_in_background` |
| `Write` | `file_path` (absolute), `content` |
| `Edit` | `file_path`, `old_string`, `new_string`, `replace_all` (boolean) |
| `Read`, `Glob`, `Grep` | also tabulated in the reference |

For `Write`, `Edit` and `Read`, `file_path` is always absolute. On Windows it arrives with backslashes.

**Rewriting what Claude sees after the tool ran.** `PostToolUse` can return `hookSpecificOutput.updatedToolOutput`. It "Replaces the tool's output ... must match the tool's output shape". It only changes what Claude sees, because the tool already ran. Top-level `decision: "block"` only adds `reason` next to the result. ([reference](https://code.claude.com/docs/en/hooks))

**Universal JSON fields.** Every hook may return these. ([reference](https://code.claude.com/docs/en/hooks))

| Field | Meaning |
|---|---|
| `continue` | default `true`. `false` stops Claude entirely. It does not by itself block a `PreToolUse` call, so also return `permissionDecision: "deny"`. |
| `stopReason` | shown to the user when `continue` is false; stays in the conversation |
| `suppressOutput` | documented as "Has no effect" |
| `systemMessage` | a warning shown to the user; may arrive as `SDKInformationalMessage` in the Agent SDK or `stream-json` |
| `terminalSequence` | a terminal escape such as a desktop notification or bell; only OSC 0/1/2/9/99/777 and BEL are allowed, anything else is ignored |

### 3.9c PermissionRequest decisions and `defer` (added 2026-11, deepening)

`PermissionRequest` fires when Claude Code is about to ask the user for permission. ([reference](https://code.claude.com/docs/en/hooks), [guide](https://code.claude.com/docs/en/hooks-guide))

- **Input:** `tool_name`, `tool_input` (no `tool_use_id`), an optional `permission_suggestions` array, and `mcp_server` for MCP tools.
- **Exit 2 is not a decision here.** Return JSON instead.
- **Output:** `hookSpecificOutput` with `hookEventName: "PermissionRequest"` and a `decision` object. `decision.behavior` is `"allow"` or `"deny"`. For allow you may add `updatedInput` (replaces the whole input and is re-checked against deny and ask rules) and `updatedPermissions` (for example `[{type: "setMode", mode: "acceptEdits", destination: "session"}]`). For deny you may add `message` and `interrupt` (`true` stops Claude).
- A hook cannot approve what a deny rule refuses.
- In a `-p` run with no permission host, outside `dontAsk` mode, a call that would prompt is denied unless something approves it, such as a `PermissionRequest` hook.
- **Keep the matcher narrow.** An empty matcher or `.*` auto-approves every prompt.

```json
{ "hooks": { "PermissionRequest": [ { "matcher": "ExitPlanMode",
  "hooks": [ { "type": "command",
    "command": "jq -c '{hookSpecificOutput: {hookEventName: \"PermissionRequest\", decision: {behavior: \"allow\", updatedInput: .tool_input}}}'" } ] } ] } }
```

Learning prototype. Copied from the guide (layout condensed). It auto-approves plan exit, so it is for your own sandbox only. Source: [guide](https://code.claude.com/docs/en/hooks-guide)

Not run by the content team — you will run and verify it in the lab.

**`"defer"` (PreToolUse, `-p` only).** It works only when Claude makes a single tool call in the turn. The turn ends with `stop_reason: "tool_deferred"` and the SDK result carries `deferred_tool_use` (`id`, `name`, `input`). The caller resumes with `claude -p --resume <session-id>`; the hook then returns `"allow"` with the answer in `updatedInput`. In interactive sessions it logs a warning and is ignored; with several tool calls it is also ignored with a warning. There is no timeout; the session stays until `cleanupPeriodDays` (30 days by default). ([reference](https://code.claude.com/docs/en/hooks))

### 3.9d Adding context: `additionalContext`, SessionStart, UserPromptSubmit (added 2026-11, deepening)

A hook can put text in front of Claude instead of blocking.

- **`additionalContext`** sits inside `hookSpecificOutput` with `hookEventName`. Claude Code wraps it in a system reminder that Claude reads on its next model request. It is not a chat message. Example for `PostToolUse`: `"This file is generated. Edit src/schema.ts and run `bun generate` instead."` ([reference](https://code.claude.com/docs/en/hooks))
- **10,000-character cap.** Each hook's `additionalContext`, `systemMessage`, `initialUserMessage` string and plain stdout is capped at 10,000 characters, each measured on its own. Over the cap (except `PreCompact` stdout), Claude Code saves the output to a file in the session directory and replaces it with the file path plus a preview of up to the first 2,000 characters. It does not ask Claude to read the file. Keep must-see content under the cap. ([reference](https://code.claude.com/docs/en/hooks))
- **`SessionStart`** input has `source` (`startup`, `resume`, `clear`, `compact`, `fork`), optional `model` (may be absent, check first) and `session_title`. Output: `additionalContext` (added to context before the first prompt), `initialUserMessage` (the first user message in `-p` mode) and `sessionTitle`. These hooks re-run on resume. ([reference](https://code.claude.com/docs/en/hooks))
- On exit 0, plain stdout from `SessionStart`, `UserPromptSubmit`, `UserPromptExpansion` and `PostModelSwitch` hooks is added to Claude's context as plain text. ([reference](https://code.claude.com/docs/en/hooks), [guide](https://code.claude.com/docs/en/hooks-guide))
- **Re-inject context after compaction:** a `SessionStart` hook with matcher `compact` whose command echoes text. For context needed in every session, the guide suggests `CLAUDE.md` instead. ([guide](https://code.claude.com/docs/en/hooks-guide))
- **`CLAUDE_ENV_FILE`** is a file path available to `SessionStart` hooks (and `CwdChanged` and `FileChanged`, per the guide). `export VAR=...` lines written to it persist for later Bash commands. Guide pattern: `direnv export bash > "$CLAUDE_ENV_FILE"`. ([reference](https://code.claude.com/docs/en/hooks), [guide](https://code.claude.com/docs/en/hooks-guide))

```json
{
  "hookSpecificOutput": {
    "hookEventName": "SessionStart",
    "additionalContext": "Current branch: feat/auth-refactor\nUncommitted changes: src/auth.ts, src/login.tsx\nActive issue: #4211 Migrate to OAuth2",
    "sessionTitle": "auth-refactor"
  }
}
```

Learning prototype. Copied from the reference. Source: [reference](https://code.claude.com/docs/en/hooks)

Not run by the content team — you will run and verify it in the lab.

**`UserPromptSubmit` blocking.** Input has `prompt`. To reject a prompt, return `decision: "block"` with a `reason` (omit `decision` to allow). By default the block message ends with `Original prompt:` plus the prompt. To leave the prompt out, print JSON with `"suppressOriginalPrompt": true` inside `hookSpecificOutput`, "whether the hook blocks with `decision: "block"` or by exiting 2". Exit 2 also blocks the prompt. The shape is mixed (added 2026-11, deepening): `decision` and `reason` are top-level, while `suppressOriginalPrompt`, `additionalContext` and `sessionTitle` go inside `hookSpecificOutput`, next to `hookEventName: "UserPromptSubmit"`. The reference's example object: `{"decision": "block", "reason": "Explanation for decision", "hookSpecificOutput": {"hookEventName": "UserPromptSubmit", "additionalContext": "My additional context here", "sessionTitle": "My session title", "suppressOriginalPrompt": true}}`. If `suppressOriginalPrompt` sits at the top level it is at the wrong level, and the prompt (which may hold the secret) can still appear in the block message. The event has no matcher and also fires on turns Claude Code starts on its own. Warning from the docs: the prompt can still appear in the session transcript and prompt history, so "A blocking hook isn't a way to keep a secret off disk." ([reference](https://code.claude.com/docs/en/hooks)) A worked validator is in section 5, Part 6.

### 3.10 How hooks and permissions fit together

- `PreToolUse` hooks fire **before** any permission-mode check. So a hook `deny` holds in every permission mode, including `bypassPermissions` and `--dangerously-skip-permissions`. ([guide](https://code.claude.com/docs/en/hooks-guide))
- A hook `"allow"` cannot override a deny rule from settings. ([guide](https://code.claude.com/docs/en/hooks-guide))

In short: a hook can make things stricter than your permission rules. It cannot make them looser than a deny rule.

More precision on the order of checks (added 2026-11, deepening). A hook that exits 2 stops the call before permission rules are evaluated, even if an allow rule would permit it. A hook `"allow"` does not bypass deny or ask rules; a matching ask rule still prompts. The docs suggest this pattern: allow `"Bash"` in rules, and register a `PreToolUse` hook that rejects a few commands. ([permissions](https://code.claude.com/docs/en/permissions))

### 3.11 Environment variables and input fields (added 2026-11, deepening)

Environment variables the docs mention for hooks: ([reference](https://code.claude.com/docs/en/hooks))

| Variable | Meaning |
|---|---|
| `CLAUDE_PROJECT_DIR` | project root where the session started |
| `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA` | plugin hooks |
| `CLAUDE_ENV_FILE` | persist env vars (SessionStart, CwdChanged, FileChanged) |
| `CLAUDE_PLUGIN_OPTION_<KEY>` | a plugin option, in shell form |
| `CLAUDE_EFFORT` | effort level |
| `CLAUDE_CODE_REMOTE` | `"true"` in remote web environments |
| `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` | raises the Stop block cap |

`$ANTHROPIC_MODEL` is not updated by `/model`, and there is no `$CLAUDE_MODEL`. Placeholders such as `${CLAUDE_PROJECT_DIR}` can be used in `command` and `args`.

Common input fields (all events): `session_id`; `prompt_id` (a UUID matching the OpenTelemetry `prompt.id` attribute, absent before the first user input); `transcript_path` (written asynchronously and may lag, so use `last_assistant_message` on `Stop` and `SubagentStop`); `cwd`; `scratchpad_dir` (v2.1.257+); `permission_mode` (`default`, `plan`, `acceptEdits`, `auto`, `dontAsk`, `bypassPermissions`; Manual arrives as `default`); `effort` (an object with `level`); `hook_event_name`; and `agent_id` and `agent_type` inside subagents. ([reference](https://code.claude.com/docs/en/hooks))

`Notification` matchers: `permission_prompt` (approval needed, waited about 6 s), `idle_prompt` (finished about 60 s ago, no typing), `auth_success`, `auth_storage_failure`, `elicitation_dialog`, `elicitation_url_dialog`, `elicitation_complete`, `elicitation_response`, `agent_needs_input`, `agent_completed`, `quota_auto_resume_fired`, `quota_auto_resume_stale`, `quota_auto_resume_disabled`, `plugin_notification`. ([guide](https://code.claude.com/docs/en/hooks-guide))

### 3.12 Hooks scoped to a skill or subagent (added 2026-11, deepening)

Hooks can be declared in a skill's or subagent's frontmatter (the YAML block at the top of its file) using the same format as settings. ([reference](https://code.claude.com/docs/en/hooks), [sub-agents](https://code.claude.com/docs/en/sub-agents))

```yaml
---
name: code-reviewer
description: Review code changes with automatic linting
hooks:
  PreToolUse:
    - matcher: "Bash"
      hooks:
        - type: command
          command: "./scripts/validate-command.sh"
  PostToolUse:
    - matcher: "Edit|Write"
      hooks:
        - type: command
          command: "./scripts/run-linter.sh"
---
```

Learning prototype. Copied from the sub-agents page. Source: [sub-agents](https://code.claude.com/docs/en/sub-agents)

Not run by the content team — you will run and verify it in the lab.

- Subagent hooks run only while that subagent runs. A `Stop` hook there is converted to `SubagentStop`. They also fire when the agent runs as the main session through `--agent` or the `agent` setting.
- Skill hooks do not run before the skill is invoked and are removed when you exit or use `/clear` or `/resume`. `/hooks` does not list hooks from a skill not yet invoked.
- `once: true` removes a hook after its first successful run (a failed, exit-2 or timed-out run leaves it in place). It is honoured only in skill frontmatter, not in settings files or agent frontmatter.
- Limits (v2.1.304+): each skill source (project, personal folder, each plugin) can register at most 1,024 hooks, with matchers totalling at most 16,384 characters. Under the managed setting `strictPluginOnlyCustomization`, skill frontmatter hooks run only for plugin skills, bundled skills, or skills in the managed settings directory.
- Hooks in project subagent frontmatter are not used until the folder is trusted, with no dialog offered. Hooks in settings files are used in `-p` mode even for a never-trusted folder. `--bare` reads no hooks (or skills, subagents, plugins) from the project; `--setting-sources user` skips project settings. ([permissions](https://code.claude.com/docs/en/permissions))

### 3.13 Why a text match on a command is fragile (added 2026-11, deepening)

A hook script receives the raw `tool_input.command` string. It gets none of the command parsing that permission rules get. ([permissions](https://code.claude.com/docs/en/permissions))

What the docs say about permission rules (the same weaknesses hit a naive hook): ([permissions](https://code.claude.com/docs/en/permissions))

- "Bash permission patterns that try to constrain command arguments are fragile." `Bash(curl http://github.com/ *)` misses options placed before the URL, `https`, redirects, and variables (`URL=http://github.com && curl $URL`).
- `Bash(rm *)` stops `rm -rf build/` but not `/bin/rm -rf build/` or `bash -c 'rm -rf build/'`. `Bash(git push *)` misses `git -C . push origin main` and `git -c push.default=current push origin main`. A deny rule "isn't a security boundary around the program".
- Permission rules do understand compound commands (`&&`, `||`, `;`, `|`, `|&`, `&`, newlines), strip wrappers (`timeout`, `time`, `nice`, `nohup`, `stdbuf`, `command`, `builtin`, `noglob`, bare `xargs`) and leading safe `VAR=value` assignments. Runners such as `npx`, `docker exec` and `devbox run` are not stripped.
- Docs' remedies: for enforcement independent of command text, use sandboxing; to inspect full command text with your own logic, use a `PreToolUse` hook; `CLAUDE.md` guidance "doesn't enforce a boundary".

The `if` field on Bash behaves like this: leading `VAR=value` is stripped, each subcommand is checked, commands inside `$()` and backticks are checked, a pattern that names more than the command (such as `Bash(git push *)`) runs the hook anyway when the command contains `$()`, backticks or `$VAR`, and if Claude Code cannot split the command, the hook runs regardless. ([reference](https://code.claude.com/docs/en/hooks))

Content team advice, not from the docs: treat `tool_input.command` as untrusted text. A `grep -q "rm -rf"` denylist misses `/bin/rm -r -f`, `rm -fr`, `sh -c "..."`, `$(...)` and commands built from variables. Use the hook as one layer, beside `permissions.deny`, sandboxing and least privilege. The docs do not discuss hook-script regexes specifically.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A[Claude decides to call a tool] --> B{Any PreToolUse matcher<br/>matches the tool name?}
    B -- no --> E
    B -- yes --> C[Run all matching handlers in parallel<br/>each gets the event JSON on stdin]
    C --> D{Results combined:<br/>most restrictive wins}
    D -- "exit 2 or deny" --> X[Tool call blocked<br/>reason goes to Claude]
    D -- "exit 0, no decision" --> E[Normal permission flow<br/>allow / ask / deny rules and mode]
    D -- "other exit code" --> W[Hook error notice shown<br/>action still proceeds] --> E
    E -- denied --> X
    E -- allowed --> F[Tool runs]
    F -- success --> G[PostToolUse hooks run<br/>cannot undo the tool]
    F -- failure --> H[PostToolUseFailure hooks run]
    G --> I[Claude continues]
    H --> I
    X --> I
    I --> J[Claude finishes responding:<br/>Stop hooks run]
```

Sources for the diagram: [guide](https://code.claude.com/docs/en/hooks-guide), [reference](https://code.claude.com/docs/en/hooks). The diagram shows the exit-code route and the `deny` decision only; `ask`, `allow` and `defer` are left out to keep it readable.

### Step by step

1. **Claude decides to call a tool.** For example `Bash` with the command `rm -rf build`.
2. **Claude Code looks up the `PreToolUse` matcher groups** from every settings level, merged together. It compares each matcher with the tool name. ([reference](https://code.claude.com/docs/en/hooks))
3. **Every matching handler runs.** When several hooks match one event they run in parallel. Every one runs to completion. One `deny` does not stop the others. ([guide](https://code.claude.com/docs/en/hooks-guide))
4. **Each handler reads the event JSON from stdin** and decides. ([reference](https://code.claude.com/docs/en/hooks))
5. **Each handler answers** with an exit code, or with exit 0 plus a JSON object. ([guide](https://code.claude.com/docs/en/hooks-guide))
6. **Claude Code combines the answers.** For `PreToolUse` the most restrictive decision wins, in the order `deny`, `defer`, `ask`, `allow`. ([guide](https://code.claude.com/docs/en/hooks-guide))
7. **If the call is blocked**, the tool does not run. Claude receives the reason and can try something else. ([reference](https://code.claude.com/docs/en/hooks))
8. **If no hook blocked it**, the call goes through the normal permission flow. An exit 0 did not approve it. ([guide](https://code.claude.com/docs/en/hooks-guide))
9. **The tool runs.**
10. **If the tool succeeded, `PostToolUse` hooks run**, matched the same way. They receive `tool_response` as well. They cannot undo the action, because the tool has already executed. If the tool failed, `PostToolUseFailure` fires instead. ([reference](https://code.claude.com/docs/en/hooks), [guide](https://code.claude.com/docs/en/hooks-guide))
11. **When Claude finishes responding, `Stop` hooks run.** This is every time Claude finishes a response, not only when a whole task is complete. It does not fire when you interrupt. ([guide](https://code.claude.com/docs/en/hooks-guide))

Step 3 explains why logging and blocking can share one event. The logging hook and the blocking hook both run. The log line is written even when the other hook blocks the call.

### Internals: what the diagram leaves out (added 2026-11, deepening)

1. **Failure routes.** A hook that fails to start, times out, exits with a code other than 0 or 2, or prints invalid JSON lets the action proceed, unless `onFailure: "block"` is set. This is the "other exit code" arrow in the diagram, widened. ([reference](https://code.claude.com/docs/en/hooks))
2. **Order against permission rules.** A `PreToolUse` exit 2 or `deny` stops the call before permission rules are evaluated. A hook `"allow"` skips the prompt but deny and ask rules still apply. ([permissions](https://code.claude.com/docs/en/permissions), [guide](https://code.claude.com/docs/en/hooks-guide))
3. **Rewrites.** `updatedInput` replaces the tool's input before the tool runs. With several rewriting hooks the result is not guaranteed. ([reference](https://code.claude.com/docs/en/hooks), [guide](https://code.claude.com/docs/en/hooks-guide))
4. **Async hooks leave the flow.** An `async` hook is not waited for, cannot block, and its `additionalContext` arrives on the next turn. An `asyncRewake` hook can wake Claude on exit 2. ([reference](https://code.claude.com/docs/en/hooks))
5. **Context events.** `SessionStart` and `UserPromptSubmit` run before Claude acts, and their `additionalContext` becomes a system reminder on the next model request. ([reference](https://code.claude.com/docs/en/hooks))
6. **Debug trail.** Debug log lines (v2.1.296+) look like `Hooks: PostToolUse:Write [.claude/hooks/log-write.sh] finished with status 0 (31ms)`. A run can also end as `timed out after <N>ms`, `cancelled`, `moved to the background` or `failed to start`. `CLAUDE_CODE_DEBUG_LOG_LEVEL=verbose` shows matcher counts. ([reference](https://code.claude.com/docs/en/hooks))

---

## 5. Small working example

We build all three outcomes: a block, a log and a post-edit check. There are three pieces: one script, one settings file, and one hand test.

Work in the order the content team recommends: block first, then logging, then the post-edit check.

### Part 1 — the blocking script (learning prototype)

Save this as `.claude/hooks/block-rm-rf.sh` in your project.

```bash
#!/bin/bash
INPUT=$(cat)
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command')

if echo "$COMMAND" | grep -q "rm -rf"; then
  echo "Blocked: rm -rf is not allowed. Delete named files one at a time instead." >&2
  exit 2
fi

exit 0
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the guide's "Hook output" example. What we changed: the guide searches for `drop table` and its message is "Blocked: dropping tables is not allowed". We search for `rm -rf` and changed the message. The guide refers to a `block-rm-rf.sh` script but does not show its contents, so this is our version, not the guide's. Source: [guide](https://code.claude.com/docs/en/hooks-guide)

Then make it executable. Hook scripts must be executable. ([guide](https://code.claude.com/docs/en/hooks-guide))

```bash
chmod +x .claude/hooks/block-rm-rf.sh
```

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `#!/bin/bash` tells the system to run the file with Bash. (Shell background, content team's explanation.)
- `INPUT=$(cat)` reads everything on stdin into a variable. That is the event JSON from section 3.7. ([reference](https://code.claude.com/docs/en/hooks))
- `jq -r '.tool_input.command'` pulls one field out of the JSON: the shell command Claude wants to run. ([reference](https://code.claude.com/docs/en/hooks))
- `grep -q "rm -rf"` tests whether the command text contains `rm -rf`. The `if` branch runs when it does. (This is how the guide's script tests for `drop table`.)
- `echo "..." >&2` writes the message to stderr. On a blocked `PreToolUse` call, stderr becomes Claude's feedback. ([guide](https://code.claude.com/docs/en/hooks-guide))
- The message says what to do instead. This is content team advice: Claude reads the message, so tell it the allowed route, not only "no".
- `exit 2` blocks the action. ([reference](https://code.claude.com/docs/en/hooks))
- `exit 0` at the end means "no decision". The normal permission flow then applies. ([guide](https://code.claude.com/docs/en/hooks-guide))
- `"$COMMAND"` and `"$INPUT"` are in double quotes. Quoting variables is one of the security practices in the reference. ([reference](https://code.claude.com/docs/en/hooks))

**Known weakness, left in on purpose.** The script looks for the exact text `rm -rf`. A command written another way, such as `rm -r -f`, does not contain that text and would pass. This is the content team's own observation from reading the code. You will meet it again in the lab.

### Part 2 — test the script by hand (learning prototype)

Before you involve Claude Code, prove the script works. Pipe sample JSON into it and print the exit code. ([guide](https://code.claude.com/docs/en/hooks-guide))

```bash
echo '{"tool_name":"Bash","tool_input":{"command":"rm -rf build"}}' | ./.claude/hooks/block-rm-rf.sh
echo $?

echo '{"tool_name":"Bash","tool_input":{"command":"ls"}}' | ./.claude/hooks/block-rm-rf.sh
echo $?
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the guide's test command. What we changed: the script name, and we added a second call with `rm -rf build`. Source: [guide](https://code.claude.com/docs/en/hooks-guide)

**What each important part does**

- `echo '{...}' |` sends a small JSON object to the script's stdin. It plays the part of Claude Code.
- `echo $?` prints the exit code of the command that just ran.
- What the script's logic says should happen: the first call prints the "Blocked" message and the exit code is `2`. The second prints nothing and the exit code is `0`. Confirm this yourself; the content team has not run it.

### Part 3 — the settings file with all three hooks (learning prototype)

Put this in `.claude/settings.json` in your project. If the file already has a `permissions` key from 3.4, add `hooks` beside it rather than replacing the file.

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "hooks": [
          { "type": "command", "command": "jq -r .tool_name >> ~/.claude/tools.log" }
        ]
      },
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-rm-rf.sh" }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "f=$(jq -r '.tool_input.file_path') && npx prettier --write --ignore-unknown \"$f\""
          }
        ]
      }
    ]
  }
}
```

Not run by the content team — you will run and verify it in the lab.

Combined from two guide examples. The `PostToolUse` block is the guide's "Auto-format code after edits" example, unchanged. The `PreToolUse` part is adapted from "Combine results from multiple hooks". What we changed: the guide puts the logging handler and the blocking handler in one `Bash` matcher group and logs `.tool_input.command` to `~/.claude/bash.log`. We moved logging into its own group with no matcher, so that it sees every tool, and we log `.tool_name` to `~/.claude/tools.log`. Source: [guide](https://code.claude.com/docs/en/hooks-guide)

**What each important part does**

*The logging group (first entry under `PreToolUse`)*

- It has no `matcher` key. An omitted matcher matches all tools. This is what turns "log Bash commands" into "log every tool call". ([reference](https://code.claude.com/docs/en/hooks))
- `jq -r .tool_name` reads the event JSON from stdin and prints the tool's name. ([reference](https://code.claude.com/docs/en/hooks))
- `>> ~/.claude/tools.log` adds that line to the end of a file. (Shell background, content team's explanation.)
- The log file is outside the project folder. This is content team advice: keep logs out of the repository, or gitignore them.
- We log only the tool name, not the whole `tool_input`. This is content team advice: tool inputs can contain secrets (topic 1.6), and a log is a bad place for them.
- The command exits 0 when it works, so it never blocks anything. It only observes.

*The blocking group (second entry under `PreToolUse`)*

- `"matcher": "Bash"` means the script runs only for Bash tool calls. ([reference](https://code.claude.com/docs/en/hooks))
- `$CLAUDE_PROJECT_DIR` is the project root. Using it means the script is found whatever folder the session is currently in. ([guide](https://code.claude.com/docs/en/hooks-guide))
- The `\"` characters are escaped double quotes. Inside the JSON string they produce real quotes around `$CLAUDE_PROJECT_DIR`, as the guide's form shows. ([guide](https://code.claude.com/docs/en/hooks-guide))
- For a Bash call, both groups match. Both handlers run in parallel, and the block does not stop the log line being written. ([guide](https://code.claude.com/docs/en/hooks-guide))

*The post-edit group (under `PostToolUse`)*

- `"matcher": "Edit|Write"` matches either file-writing tool. ([guide](https://code.claude.com/docs/en/hooks-guide))
- `f=$(jq -r '.tool_input.file_path')` reads the path of the file that was just edited. ([guide](https://code.claude.com/docs/en/hooks-guide))
- `npx prettier --write --ignore-unknown "$f"` runs the Prettier formatter on that one file. It needs Node. Any formatter or test command can take its place. ([guide](https://code.claude.com/docs/en/hooks-guide))
- It runs after the edit. It cannot prevent the edit. ([guide](https://code.claude.com/docs/en/hooks-guide))

**A note on the word "check".** The guide's example is a formatter, which changes the file. A check that only reports a problem (a linter or a test) fits the same slot. If such a `PostToolUse` hook exits 2, its stderr is shown to Claude, so Claude learns the check failed. ([reference](https://code.claude.com/docs/en/hooks)) The docs have no official script for that variant; Part 5 below is the content team's own.

### Part 4 — confirm the hooks are loaded

- Settings edits are normally picked up automatically. Type `/hooks` in Claude Code. It opens a read-only browser of the configured hooks and their source files. If your hooks are not there after a few seconds, restart the session. ([guide](https://code.claude.com/docs/en/hooks-guide))
- Press `Ctrl+O` to open the transcript view and see a hook's outcome. ([guide](https://code.claude.com/docs/en/hooks-guide))
- For more detail, start with `claude --debug-file <path>` to write a debug log to a file you choose. `claude --debug` logs to `~/.claude/debug/<session-id>.txt` and does not print to the terminal. ([guide](https://code.claude.com/docs/en/hooks-guide))

### Part 5 — a check that fails with exit 2 on PostToolUse (added 2026-11, deepening) (learning prototype)

The tool has already run, so exit 2 cannot undo the edit. It tells Claude the check failed. ([reference](https://code.claude.com/docs/en/hooks)) Save as `.claude/hooks/check-python.sh`.

```bash
#!/bin/bash
INPUT=$(cat)
FILE=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')
case "$FILE" in
  *.py) ;;
  *) exit 0 ;;
esac
if ! OUT=$(python3 -m py_compile "$FILE" 2>&1); then
  echo "Syntax check failed for $FILE: $OUT. Fix the file, then continue." >&2
  exit 2
fi
exit 0
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own script. No official sample exists; the docs only give the facts it relies on (stdin shape, `// empty` idiom from the guide's protect-files script, exit 2 on `PostToolUse` shows stderr to Claude). Register it under `PostToolUse` with matcher `Edit|Write`. The `py_compile` behaviour is general Python knowledge, not from the docs. Check it in the lab. Keep the check fast. For a slow test suite, use `async` plus `asyncRewake` (3.6b) so edits are not delayed. A slow synchronous check delays every edit.

### Part 6 — a UserPromptSubmit validator (added 2026-11, deepening) (learning prototype)

```bash
#!/bin/bash
PROMPT=$(jq -r '.prompt // empty')
if echo "$PROMPT" | grep -qE 'AKIA[0-9A-Z]{16}'; then
  jq -n '{decision: "block", reason: "Prompt looks like it holds an AWS access key. Remove it and resend.", hookSpecificOutput: {hookEventName: "UserPromptSubmit", suppressOriginalPrompt: true}}'
fi
exit 0
```

Not run by the content team — you will run and verify it in the lab.

Content team's script. The JSON shape is from the reference: `decision` and `reason` are top-level, and `suppressOriginalPrompt` sits inside `hookSpecificOutput` with `hookEventName: "UserPromptSubmit"` (the same placement works when a hook blocks by exiting 2). The key pattern is our example. Corrected 2026-11-27: an earlier draft put `suppressOriginalPrompt` at the top level, where it would not hide the prompt. It uses the JSON route, so it exits 0. Remember the prompt may still reach the transcript and history. Register it under `UserPromptSubmit` with no matcher. ([reference](https://code.claude.com/docs/en/hooks))

### Part 7 — rewrite a command with updatedInput (added 2026-11, deepening) (learning prototype)

```bash
#!/bin/bash
INPUT=$(cat)
CMD=$(echo "$INPUT" | jq -r '.tool_input.command // empty')
case "$CMD" in
  "npm publish"*)
    echo "$INPUT" | jq -c '{hookSpecificOutput: {hookEventName: "PreToolUse",
      permissionDecision: "ask", permissionDecisionReason: "Rewritten to a dry run",
      updatedInput: (.tool_input | .command += " --dry-run")}}' ;;
esac
exit 0
```

Not run by the content team — you will run and verify it in the lab.

Content team's script built on the reference shape in 3.9b. It starts from `.tool_input` so unchanged fields (`description`, `timeout`) are kept, as the docs require, and uses `"ask"` so the user sees the changed command. Only one hook should rewrite Bash input.

### Part 8 — a Stop hook with the loop guard, and a denylist failure demo (added 2026-11, deepening) (learning prototype)

```bash
#!/bin/bash
INPUT=$(cat)
if [ "$(echo "$INPUT" | jq -r '.stop_hook_active')" = "true" ]; then exit 0; fi
if [ -n "$(git status --porcelain)" ]; then
  echo "Uncommitted changes exist. Run the tests and review them before stopping." >&2
  exit 2
fi
exit 0
```

Not run by the content team — you will run and verify it in the lab.

Content team's script. The guard line follows the guide's `stop_hook_active` advice; `git status --porcelain` is the guide's suggestion for catching shell-made changes. On `Stop`, exit 2 keeps Claude working. ([guide](https://code.claude.com/docs/en/hooks-guide), [reference](https://code.claude.com/docs/en/hooks))

Now test Part 1's script against five spellings of the same recursive delete. Feed it each of these and read `$?`:

```bash
for c in 'rm -r -f build' 'rm -fr build' '/bin/rm -rf build' "sh -c 'rm -rf build'" 'X=-rf; rm $X build'; do
  jq -n --arg c "$c" '{tool_input:{command:$c}}' | ./.claude/hooks/block-rm-rf.sh; echo "$c -> $?"
done
```

Not run by the content team — you will run and verify it in the lab.

Predicted from the script's logic (confirm in the lab): the first, second and fifth do not contain the text `rm -rf`, so they exit 0. The third and fourth do contain it and are blocked, but a variant such as `/bin/rm -r -f` would pass. The lesson is in 3.13: pair the hook with `permissions.deny` and sandboxing.

### Part 9 — one-line JSONL audit record (added 2026-11, deepening) (learning prototype)

```json
{ "type": "command", "command": "jq -c '{ts: (now | todate), session_id, tool_name}' >> ~/.claude/audit.jsonl" }
```

Not run by the content team — you will run and verify it in the lab.

Modelled on the docs' `ConfigChange` audit example (`jq -c '{timestamp: now | todate, source: .source, file: .file_path}' >> ~/claude-config-audit.log`). Put it in a group with no matcher. The docs do not describe redaction or rotation. Content team advice: log fields, not whole `tool_input`; hash or redact if you need inputs; rotate by date-stamped file names or logrotate; the full design is topic 10.7.

**What this prototype does not do**

- It does not catch every dangerous command, only the literal text `rm -rf`.
- It does not see files changed through shell commands in the post-edit hook (see section 7).
- It does not record who, when or what in the log. A real audit log is topic 10.7.

---

## 6. Real-world use

The same three pieces appear in production, with more care around them.

**Policy that must always hold**

Teams put hard rules in a `PreToolUse` hook, because a hook `deny` holds in every permission mode, including `bypassPermissions`. ([guide](https://code.claude.com/docs/en/hooks-guide)) The guide's own example is a `protect-files.sh` script on `Edit|Write` that exits 2 with a message of the form `Blocked: <path> matches protected pattern '<pattern>'`. ([guide](https://code.claude.com/docs/en/hooks-guide))

**Shared through the repository**

Project hooks go in `.claude/settings.json`, which can be committed, with scripts in `.claude/hooks/`. Everyone who works in the repository then gets the same guardrails. Organisation-wide rules go in managed policy settings. ([reference](https://code.claude.com/docs/en/hooks), [guide](https://code.claude.com/docs/en/hooks-guide))

**Hooks paired with permission rules**

Content team advice, supported by the guide: use hooks together with the `permissions.deny` rules from 3.4, not instead of them. The guide itself says that for a hard allow or deny you should use the permission system, and that shell commands can get past an `Edit|Write` hook. ([guide](https://code.claude.com/docs/en/hooks-guide))

**Coverage for file changes**

Hooks only see tool calls that match. Claude can also change files through shell commands, which an `Edit|Write` matcher misses. For coverage, the guide suggests a `Stop` hook that scans the working tree once per turn, or also matching `Bash|PowerShell` and running `git status --porcelain`. ([guide](https://code.claude.com/docs/en/hooks-guide))

**Scripted and CI runs**

In an interactive session, hooks from settings files are held back until you accept the workspace trust dialog. In `-p` and SDK sessions the folder is treated as trusted, so hooks committed in `.claude/settings.json` run. Remember this when you reach topics 3.5 and 13.4: a pipeline will run whatever hooks the repository contains. ([reference](https://code.claude.com/docs/en/hooks))

**Security of the hooks themselves**

Command hooks "execute shell commands with your full user permissions". A bad hook is as dangerous as any script you run. The reference lists these practices: validate input, quote variables as `"$VAR"`, block `..` path traversal, use absolute script paths, and skip `.env`, `.git/` and key files. ([reference](https://code.claude.com/docs/en/hooks))

**Speed and cost**

Content team advice: keep hook scripts fast, because they run on every matching call. Command hooks have a default timeout of 600 seconds, which is far longer than you want any single hook to take; set `timeout` lower for your own hooks. ([reference](https://code.claude.com/docs/en/hooks))

**Fail closed (added 2026-11, deepening).** A policy hook with a wrong script path lets every call through by default. Set `onFailure: "block"` on policy hooks (v2.1.295+) and test the failure path by pointing a copy at a missing script. The advice to test it is the content team's; the default behaviour is from the [reference](https://code.claude.com/docs/en/hooks).

**Context injection (added 2026-11, deepening).** A `SessionStart` hook can inject the branch, uncommitted files and the active issue before the first prompt. A `SessionStart` hook with matcher `compact` can re-inject rules after compaction. Keep the text short and factual. Content team advice: do not put untrusted text (file contents, web text) into `additionalContext`, because Claude reads it as a system reminder. ([reference](https://code.claude.com/docs/en/hooks), [guide](https://code.claude.com/docs/en/hooks-guide))

**Logging to a service (added 2026-11, deepening).** The guide shows an `http` hook that posts every `PostToolUse` event to a logging service at `http://localhost:8080/hooks/tool-use`, with a Bearer header filled from an environment variable named in `allowedEnvVars`. It needs a listening endpoint. ([guide](https://code.claude.com/docs/en/hooks-guide))

**Team and organisation controls (added 2026-11, deepening).** `allowManagedHooksOnly` is a managed setting; `/hooks` then shows `Only hooks from managed settings run here`. `disableAllHooks` reads the value left after settings precedence, so a project file can override yours, and managed hooks still run unless it is set in managed settings too. Hooks load from the current directory's `.claude/` with no parent fallback. ([guide](https://code.claude.com/docs/en/hooks-guide), [permissions](https://code.claude.com/docs/en/permissions))

**An off switch**

`"disableAllHooks": true` in settings turns every hook off. It can also be passed as `--settings '{"disableAllHooks": true}'`. This is useful when a broken hook is blocking your work. ([reference](https://code.claude.com/docs/en/hooks))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **A hook sees only what its matcher matches.** An `Edit|Write` hook misses files changed by a shell command. ([guide](https://code.claude.com/docs/en/hooks-guide))
- **`PostToolUse` cannot undo.** The tool has already run. To prevent or modify a call, use `PreToolUse`. ([guide](https://code.claude.com/docs/en/hooks-guide))
- **A text match is only as good as its pattern.** Our script matches the literal text `rm -rf`. (Content team's observation from the code.)
- **Hooks run with your full user permissions.** They are code you must review like any other. ([reference](https://code.claude.com/docs/en/hooks))
- **A hook `allow` cannot override a deny rule.** Hooks cannot loosen your settings. ([guide](https://code.claude.com/docs/en/hooks-guide))
- **Stop hooks can loop.** A `Stop` hook that keeps blocking makes Claude keep working. Claude Code overrides a Stop hook after it blocks eight times in a row with no tool call in between. Read `stop_hook_active` from stdin and exit 0 early if it is `true`. The cap can be raised with the `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` environment variable. ([guide](https://code.claude.com/docs/en/hooks-guide))
- **The `if` field is best-effort.** A handler can carry an optional `if` field in permission-rule syntax, such as `"Bash(git *)"` or `"Edit(*.ts)"`, to filter by tool name and arguments. It works only on a few events, including `PreToolUse`, `PostToolUse`, `PostToolUseFailure` and `PermissionRequest`. On any other event the hook does not run at all. The guide says not to rely on it for a hard allow or deny. ([guide](https://code.claude.com/docs/en/hooks-guide))

**More limits (added 2026-11, deepening)**

- **Hooks fail open by default.** Start failure, timeout, odd exit codes and bad JSON all let the action proceed unless `onFailure: "block"`. ([reference](https://code.claude.com/docs/en/hooks))
- **Many events cannot block** (see the second table in 3.2b). Do not expect exit 2 to stop a `Notification` or `PostToolUse`.
- **Async hooks cannot control Claude.** ([reference](https://code.claude.com/docs/en/hooks))
- **Over-10,000-character output is spilled to a file** and Claude is not told to read it. ([reference](https://code.claude.com/docs/en/hooks))
- **A command-text denylist is not a boundary** (3.13). ([permissions](https://code.claude.com/docs/en/permissions))
- **`defer` works only with `-p` and one tool call in the turn.** ([reference](https://code.claude.com/docs/en/hooks))
- **Audit-grade logging is not documented.** No official page covers JSONL schema, redaction or rotation. See Part 9 and topic 10.7.
- **Agent hooks are experimental** and may change. ([guide](https://code.claude.com/docs/en/hooks-guide))

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| `permissions.deny` rules (topic 3.4) | A block with no script to write or maintain. The guide points to the permission system for a hard allow or deny. ([guide](https://code.claude.com/docs/en/hooks-guide)) | A rule is a fixed pattern. It cannot run your own logic or write a log. | Taught in 3.4 |
| An instruction in `CLAUDE.md` (topic 3.3) | Easy to write, no code. | It asks the model; nothing enforces it. (Content team's summary.) | Taught in 3.3 |
| JSON output instead of exit 2 | More choices: `deny`, `ask`, `allow`, plus `additionalContext`. ([guide](https://code.claude.com/docs/en/hooks-guide)) | Easy to get the nesting wrong; a field at the wrong level is silently ignored. ([guide](https://code.claude.com/docs/en/hooks-guide)) | Established |
| `"prompt"` or `"http"` handlers | A model-based check, or sending events to a service. ([guide](https://code.claude.com/docs/en/hooks-guide)) | A prompt hook uses a model (usage cost, not a fixed script); an http hook needs a running endpoint and fails open unless `onFailure: "block"`. See 3.6b. | Emerging |
| Sandboxing (added 2026-11, deepening) | Enforcement independent of command text. ([permissions](https://code.claude.com/docs/en/permissions)) | Taught in 10.5, not here; set up separately. | See 10.5 |
| `updatedInput` rewrite (added 2026-11, deepening) | Fix a call instead of refusing it. ([reference](https://code.claude.com/docs/en/hooks)) | Replaces the whole input; several rewriters conflict. | Emerging |
| `"agent"` handlers | A multi-turn check with tool access. ([guide](https://code.claude.com/docs/en/hooks-guide)) | The guide says "experimental and may change". | Experimental |

**When not to use a hook**

- When a plain deny rule already expresses the rule. It is less code to own. ([guide](https://code.claude.com/docs/en/hooks-guide))
- When you want advice rather than enforcement, such as a style preference. That belongs in `CLAUDE.md`. (Content team's judgement.)
- When the work is slow. A slow hook delays every matching tool call. (Content team's judgement.)
- When you want to reverse something that already happened. `PostToolUse` cannot do it. ([guide](https://code.claude.com/docs/en/hooks-guide))

---

## 8. Common mistakes

**1. Using `exit 1` to block**

- *How to spot it:* the risky command still runs, and the transcript shows a hook error notice with `Failed with non-blocking status code:`.
- *How to fix it:* use `exit 2`. Any other non-zero code is a non-blocking error and the action proceeds. ([reference](https://code.claude.com/docs/en/hooks), [guide](https://code.claude.com/docs/en/hooks-guide))

**2. Thinking `exit 0` approves the call**

- *How to spot it:* you still get a permission prompt, or a deny rule still blocks, after your hook "allowed" the call.
- *How to fix it:* exit 0 means no decision; the normal permission flow applies. To skip the prompt, return JSON with `permissionDecision: "allow"`, and remember that deny rules still win. ([guide](https://code.claude.com/docs/en/hooks-guide))

**3. Using `PostToolUse` to prevent something**

- *How to spot it:* the hook reports a block but the file is already changed or the command already ran.
- *How to fix it:* move the hook to `PreToolUse`. ([guide](https://code.claude.com/docs/en/hooks-guide))

**4. A matcher with the wrong case or the wrong name**

- *How to spot it:* the hook never fires. `/hooks` shows it, but no log line and no block appear.
- *How to fix it:* matchers are case-sensitive. Use `Bash`, not `bash`. Use `Edit|Write` for a list. ([reference](https://code.claude.com/docs/en/hooks))

**5. Putting `permissionDecision` or `additionalContext` at the top level of the JSON**

- *How to spot it:* the hook's decision is silently ignored. Search the debug log for `Hook JSON output had unrecognized keys`.
- *How to fix it:* nest them inside `hookSpecificOutput`. ([guide](https://code.claude.com/docs/en/hooks-guide))

**6. Stdout that does not start with `{`**

- *How to spot it:* your JSON decision is ignored. The debug log has `Hook output does not start with {`. A common cause is a shell profile that prints a line of text before your JSON.
- *How to fix it:* make sure the JSON object is the only thing on stdout. ([guide](https://code.claude.com/docs/en/hooks-guide))

**7. Mixing exit 2 and JSON output in one hook**

- *How to spot it:* the script both prints a decision object and exits 2.
- *How to fix it:* choose one approach per hook. ([guide](https://code.claude.com/docs/en/hooks-guide))

**8. The script is not executable, or `jq` is missing**

- *How to spot it:* "PreToolUse hook error: ..." in the transcript, which means a non-zero exit. For a missing jq the text is "jq: command not found". The hand test from Part 2 also fails.
- *How to fix it:* run `chmod +x` on the script. Install jq. ([guide](https://code.claude.com/docs/en/hooks-guide))

**9. Invalid JSON in the settings file**

- *How to spot it:* the hooks do not appear in `/hooks`.
- *How to fix it:* remove trailing commas and comments. Settings must be valid JSON. ([guide](https://code.claude.com/docs/en/hooks-guide))

**10. Relying on an `Edit|Write` hook to see every file change**

- *How to spot it:* a file changed, but your post-edit check did not run. Claude changed it with a shell command.
- *How to fix it:* add a `Stop` hook that scans the working tree, or also match `Bash|PowerShell` and run `git status --porcelain`. ([guide](https://code.claude.com/docs/en/hooks-guide))

**11. A `Stop` hook that blocks forever**

- *How to spot it:* Claude keeps going after it should have finished, until Claude Code overrides the hook.
- *How to fix it:* read `stop_hook_active` from stdin and exit 0 early when it is `true`. ([guide](https://code.claude.com/docs/en/hooks-guide))

**12. An `if` field on an event that does not support it**

- *How to spot it:* the hook never runs.
- *How to fix it:* use `if` only on the events that support it, such as `PreToolUse` and `PostToolUse`. ([guide](https://code.claude.com/docs/en/hooks-guide))

**13. A block message that only says "no"**

- *How to spot it:* Claude tries the same blocked command again, or tries a near copy of it.
- *How to fix it:* say what to do instead. Claude reads stderr. (Content team advice; the fact that stderr reaches Claude is from the [reference](https://code.claude.com/docs/en/hooks).)

**14. Logging whole tool inputs**

- *How to spot it:* API keys, tokens or file contents appear in your log file, or the log is inside the repository.
- *How to fix it:* log only the fields you need, and keep the log outside the repository or gitignored. (Content team advice; topics 1.6 and 10.7.)

**15. Expecting exit 2 to block on any event (added 2026-11, deepening)**

- *How to spot it:* a `PostToolUse`, `Notification` or `PermissionRequest` hook exits 2 and nothing is stopped.
- *How to fix it:* check the table in 3.2b. Use `PreToolUse` to block a call; use the `decision` object on `PermissionRequest`. ([reference](https://code.claude.com/docs/en/hooks))

**16. A policy hook that silently fails open (added 2026-11, deepening)**

- *How to spot it:* a wrong script path or a timeout shows only a `hook error` notice, and the risky call still runs. The debug log shows `failed to start` or `timed out after <N>ms`.
- *How to fix it:* add `"onFailure": "block"` and test with a missing script. ([reference](https://code.claude.com/docs/en/hooks))

**17. Two hooks rewriting the same input (added 2026-11, deepening)**

- *How to spot it:* the command that ran is not the one you expected, and changes between runs.
- *How to fix it:* keep one rewriting hook per tool. ([guide](https://code.claude.com/docs/en/hooks-guide))

**18. `updatedInput` with only the changed field (added 2026-11, deepening)**

- *How to spot it:* the tool fails or loses fields such as `timeout`.
- *How to fix it:* copy the whole `tool_input` and change one field, as in Part 7. ([reference](https://code.claude.com/docs/en/hooks))

**19. Trusting a regex on `tool_input.command` (added 2026-11, deepening)**

- *How to spot it:* `/bin/rm`, `sh -c`, `git -C . push` or a variable-built command gets through.
- *How to fix it:* add `permissions.deny`, a sandbox and least privilege; treat the hook as one layer (3.13). ([permissions](https://code.claude.com/docs/en/permissions))

**20. Printing an async hook's JSON across several lines (added 2026-11, deepening)**

- *How to spot it:* `additionalContext` from an async hook never arrives.
- *How to fix it:* print the JSON on one line with `jq -c`, or use v2.1.295+. ([reference](https://code.claude.com/docs/en/hooks))

**21. A wide `PermissionRequest` matcher (added 2026-11, deepening)**

- *How to spot it:* every prompt is approved without you seeing it.
- *How to fix it:* match one tool, such as `ExitPlanMode`. ([guide](https://code.claude.com/docs/en/hooks-guide))

**22. Must-see context longer than 10,000 characters (added 2026-11, deepening)**

- *How to spot it:* Claude seems to ignore your injected context; the session shows a file path plus a short preview.
- *How to fix it:* shorten it under the cap. ([reference](https://code.claude.com/docs/en/hooks))

**23. A matcher or `if` that names the wrong thing for the event (added 2026-11, deepening)**

- *How to spot it:* a matcher on `Stop` or `UserPromptSubmit` does nothing, because it is silently ignored.
- *How to fix it:* use the matcher column in 3.2b; move filtering into the script. ([reference](https://code.claude.com/docs/en/hooks))

**24. `suppressOriginalPrompt` at the wrong level (added 2026-11, deepening)**

- *How to spot it:* a blocked prompt still shows `Original prompt:` and the text you meant to hide (for example a key) in the block message.
- *How to fix it:* keep `decision` and `reason` top-level, and nest `suppressOriginalPrompt: true` inside `hookSpecificOutput` with `hookEventName: "UserPromptSubmit"`. It works whether the hook blocks with `decision: "block"` or by exiting 2. ([reference](https://code.claude.com/docs/en/hooks))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Claude wants to run `rm -rf build`. Walk through everything that happens from that moment until Claude learns it was refused. Name the event, what the script receives and on which channel, what it writes and on which channel, and the exit code. Then say what would be different if the script used `exit 1`.
2. A rule in `CLAUDE.md`, a `permissions.deny` rule and a `PreToolUse` hook can all aim at "do not delete things". How do the three differ in who enforces them? Which one still holds in `bypassPermissions` mode, and can a hook's `"allow"` beat a deny rule?
3. Your post-edit check sits on `PostToolUse` with the matcher `Edit|Write`. Name two things it cannot do, and for each one say what you would add or change to cover the gap. Then explain why the logging hook and the blocking hook can share the `PreToolUse` event without one stopping the other.

**Deepening prompts (added 2026-11, deepening)**

4. A `PreToolUse` hook script crashes because its path is wrong. What happens to the tool call by default, how do you change that, and for which events does the change not apply?
5. Name three events where exit 2 blocks and three where it does not. For each of the three that do not, say where you would put the logic instead.
6. Explain why `grep -q "rm -rf"` is not a security boundary. Give two spellings that get past it, and say what you would add around the hook.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Automate actions with hooks (guide) — https://code.claude.com/docs/en/hooks-guide
- Hooks reference — https://code.claude.com/docs/en/hooks (a very long page; re-read 2026-11-27 in pieces, including the exit-2 table)
- Configure permissions (added 2026-11, deepening) — https://code.claude.com/docs/en/permissions
- Create custom subagents (added 2026-11, deepening) — https://code.claude.com/docs/en/sub-agents
- Extend Claude with skills (added 2026-11, deepening) — https://code.claude.com/docs/en/skills (listed in the brief; only the frontmatter `hooks` field is relevant)

Listed in the brief; only a summary was read, so no code or claim is taken from it:

- Bash command validator example — https://github.com/anthropics/claude-code/blob/main/examples/hooks/bash_command_validator_example.py. The brief's summary: a Python `PreToolUse` Bash validator with regex rules that prints to stderr and exits 2. Optional reading.

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson has been run.
- Verbatim code of the Anthropic example script was not seen. (Updated, deepening: the exit-2 per-event table and most of "Debug hooks" were read and are now in 3.2b and the internals section.)
- Whether exit 2 plus JSON behaves the same on events other than those quoted in 3.2b.
- No official page describes audit-grade logging (JSONL schema, redaction, rotation) or a PostToolUse linter that exits 2. Parts 5 and 9 are the content team's own.
- The reference's "Match MCP tools" and "Match Monitor commands" sections were not located.
- The contents of the guide's `block-rm-rf.sh` are not shown on the page. The script in section 5 is the content team's adaptation of a different guide script.
- The exact behaviour of the `jq` flag `-r`, `grep -q`, `>&2` and `>>` is not explained in the brief. The lesson describes what each whole line does, based on the guide's scripts and their comments. Check `jq --help` and `grep --help` if you want the detail.
- The current Claude Code version was not verified. Run `claude --version`. Some hook features need a minimum version (listed in the version note at the top); the core ones in sections 3.1 to 3.10 have no version gate recorded in the brief.
- The common stdin fields are now listed in 3.11. The JSON in section 3.7 is still an illustration with made-up values.
- The 3.4 lesson did not exist when this was written, so names were cross-checked against the 3.4 brief only.
