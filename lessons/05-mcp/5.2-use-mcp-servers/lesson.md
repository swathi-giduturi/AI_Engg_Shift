# 5.2 Using existing MCP servers: connecting, configuring, inspecting what a server offers

**Outcome:** you can connect an existing server to Claude Code, list what it offers, limit which of its tools may run, and find the cause when a connection fails.

**Maturity:** configuring servers with `claude mcp add`, scopes and permission rules is **Established**: it is a documented, stable command-line surface. Two things are **Emerging**: the newest modes of the MCP Inspector (its TUI mode, and a feature its page marks experimental), and the `sse` transport, which is deprecated. The set of third-party servers changes quickly; several well-known ones have been archived. ([mcp](https://code.claude.com/docs/en/mcp), [inspector](https://modelcontextprotocol.io/docs/tools/inspector), [servers repo](https://github.com/modelcontextprotocol/servers))

**Maturity of the added sections (added 2026-11, deepening):** tool search, OAuth login, `@` resources, MCP prompts, hook matchers and managed allow/deny lists are documented, versioned features: **Established**. Two things are **Emerging**: Skills over MCP (the page calls it public beta) and the MCP Registry (its page calls it a preview). ([mcp](https://code.claude.com/docs/en/mcp), [registry](https://modelcontextprotocol.io/registry/about))

**Cost note:** the practice servers named here need no account and cost nothing. The Claude Code session itself uses normal model usage. Remote servers such as Notion need an account. ([mcp](https://code.claude.com/docs/en/mcp))

---

## 1. Why this matters

**In the job description**

- **R2** — "Build custom tools, subagents, skills, slash commands, hooks, and MCP (Model Context Protocol) servers that connect agents to internal systems, APIs, and data sources." Before you build a server (topic 5.3), you need to know how a finished server is connected, inspected and limited. That is what your own server's users will do with it.
- **P1** — "Experience building or deploying MCP servers." Deploying a server includes configuring it in a client, sharing that configuration with a team, and debugging a failed connection. This lesson covers those three.

**In real systems**

An agent rarely needs a brand-new server. Most of the time a server already exists, and the work is to connect it safely. Safely means three things: the right people get the configuration, only the tools you chose may run, and you can find the cause quickly when the connection breaks.

---

## 2. Prerequisites

You need two earlier topics.

- **5.1 MCP architecture.** You must know what a host, a client and a server are, what a transport is, and that a server offers three building blocks: tools, resources and prompts. You must be able to describe one tool call travelling from the agent to the server and back.
- **3.4 Settings, permission modes and permission rules.** You must know where `.claude/settings.json` lives, and what the `allow`, `ask` and `deny` lists in it do.

This lesson also uses Claude Code itself, which you set up in 3.1.

The hook subsection (3.13, added 2026-11) assumes you have met hooks in 4.4. If you have not, read it for the matcher rules only and return after 4.4.

**Setup for the examples**

- Claude Code installed and logged in. The latest version listed on the changelog when this was written is 2.1.332 (2026-11-25). ([changelog](https://code.claude.com/docs/en/changelog))
- Node.js, for servers started with `npx` and for the MCP Inspector. The Inspector needs Node.js 22.23.4 or later, 24.22.1 or later, or 26.12.1 or later. ([inspector](https://modelcontextprotocol.io/docs/tools/inspector))
- `uvx`, only if you want the Python practice servers. ([servers repo](https://github.com/modelcontextprotocol/servers))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What "connecting a server" means

In 5.1 you learned that the **host** is the application the user works in, and that it talks to each **server** through a **client**. Here, Claude Code is the host. Connecting a server means giving Claude Code a small configuration entry. The entry has a name you choose and tells Claude Code how to reach the server.

You do not write any server code in this lesson. You only write configuration.

### 3.2 Three transports

A **transport** is the channel the messages travel over (5.1). Claude Code supports three. ([mcp](https://code.claude.com/docs/en/mcp))

| Transport | Where the server runs | Status |
|---|---|---|
| `http` | Remote, reached by a URL | Recommended for remote servers |
| `sse` | Remote, reached by a URL | Deprecated: "use HTTP where available" |
| `stdio` | A local process on your machine | Used for local servers |

For a `stdio` server, the configuration holds a command, and the server is a local process. For an `http` server, the configuration holds a URL.

### 3.3 The add command

You add a remote server like this. ([mcp](https://code.claude.com/docs/en/mcp))

```text
claude mcp add --transport http <name> <url>
```

You add a local server like this. ([mcp](https://code.claude.com/docs/en/mcp))

```text
claude mcp add [options] <name> -- <command> [args...]
```

The `--` is a **separator**. Everything before it is an option for Claude Code. Everything after it is the server's own command and is passed to the server unchanged. ([mcp](https://code.claude.com/docs/en/mcp))

The options are: ([mcp](https://code.claude.com/docs/en/mcp))

| Option | Short form | What it sets |
|---|---|---|
| `--transport` | `-t` | `http`, `sse` or `stdio` |
| `--header` | `-H` | An HTTP header to send to a remote server |
| `--env` | `-e` | Environment variables for the server, as `KEY=value` pairs. Several pairs are allowed |
| `--scope` | `-s` | `local` (the default), `project` or `user` |

There is also `claude mcp add-json <name> '<json>'`, which takes the whole entry as JSON. In that JSON, set `"type"` to `"http"`, `"sse"`, `"ws"` or `"stdio"`. ([mcp](https://code.claude.com/docs/en/mcp))

### 3.4 Scopes: who gets the server

A **scope** decides where the entry is stored and who can use it. ([mcp](https://code.claude.com/docs/en/mcp))

| Scope | Who can use it | Shared with the team? | Stored in |
|---|---|---|---|
| Local (default) | You, in this project only | No | `~/.claude.json` |
| Project | Everyone working in this project | Yes, through version control | `.mcp.json` in the project root |
| User | You, in all your projects | No | `~/.claude.json` |

Two servers in different scopes can have the same name. Then one wins, in this order: local, then project, then user, then servers bundled in plugins, then claude.ai connectors. The whole winning entry is used. Fields from the losing entries are not merged in. ([mcp](https://code.claude.com/docs/en/mcp))

Project-scoped servers come from a file that someone else may have written. So in an interactive session Claude Code asks you to approve each one before using it. Be careful: `claude -p` runs (topic 3.5) and Agent SDK runs load them **without asking**. ([mcp](https://code.claude.com/docs/en/mcp))

### 3.5 How MCP tools are named

Inside Claude Code, every tool from an MCP server gets a full name with this shape. ([mcp](https://code.claude.com/docs/en/mcp))

```text
mcp__<server>__<tool>
```

`<server>` is the name you chose in `claude mcp add`. `<tool>` is the tool's own name on the server. Note the double underscores. Servers that come bundled inside a plugin use a longer shape: `mcp__plugin_<plugin-name>_<server-name>__<tool-name>`. ([mcp](https://code.claude.com/docs/en/mcp))

This full name is what you write in permission rules. Get it wrong by one character and the rule matches nothing.

### 3.6 Listing what a server offers

You have three ways to look.

- **`claude mcp list`** in a terminal lists your servers with a health status for each. `claude mcp get <name>` shows one server's entry. ([mcp](https://code.claude.com/docs/en/mcp))
- **`/mcp`** inside a session shows server status, lets you authenticate remote servers, and lets you switch servers on and off. Selecting a tool there shows its full `mcp__<server>__<tool>` name. ([mcp](https://code.claude.com/docs/en/mcp))
- **The MCP Inspector** is a separate program (`@modelcontextprotocol/inspector`) that talks to a server directly, with no Claude Code involved. It has a web client, a command-line client (`--cli`) and a terminal-UI client (`--tui`). ([inspector](https://modelcontextprotocol.io/docs/tools/inspector))

The Inspector matters for debugging. If the Inspector can list the server's tools but Claude Code cannot, the fault is in your Claude Code configuration. If the Inspector also fails, the fault is in the server or its command.

### 3.7 Limiting which tools may run

You already know permission rules from 3.4. A rule is in one of three lists. ([permissions](https://code.claude.com/docs/en/permissions))

- **Allow** — the tool is used without asking you.
- **Ask** — Claude Code prompts you each time.
- **Deny** — the tool is blocked.

Four facts decide how these behave for MCP tools.

1. **Order.** Rules are checked deny first, then ask, then allow. The first match wins. A more specific rule does not jump the queue. So an allow rule cannot carve an exception out of a deny rule. ([permissions](https://code.claude.com/docs/en/permissions))
2. **Who enforces.** Claude Code enforces the rules, not the model. Instructions in CLAUDE.md do not change them. ([permissions](https://code.claude.com/docs/en/permissions))
3. **Globs.** A **glob** is a pattern where `*` stands for "anything". `"deny": ["mcp__*"]` denies every MCP tool. In an **allow** rule, a glob is accepted only after a literal `mcp__<server>__` prefix whose server part has no glob in it. `mcp__puppeteer__*` matches every tool of the server named `puppeteer`. `mcp__github__get_*` matches that server's tools whose names start with `get_`. An unanchored allow glob such as `"*"` or `"mcp__*"` is skipped and approves nothing. ([permissions](https://code.claude.com/docs/en/permissions))
4. **What a deny does.** A deny rule that is a bare tool name or a glob removes the tool from Claude's context entirely. Claude does not even see that it exists. ([permissions](https://code.claude.com/docs/en/permissions))

One more limit: a settings file skips any `mcp__` rule that contains parentheses. The skipped rule shows up in the invalid-settings dialog and in `claude doctor` output. To match on a parameter of an MCP tool, use a deny rule passed through `--disallowedTools` instead. ([permissions](https://code.claude.com/docs/en/permissions))

`/permissions` inside a session lists every rule and the `settings.json` file each one comes from. ([permissions](https://code.claude.com/docs/en/permissions))

### 3.8 Limiting a server: deeper detail (added 2026-11, deepening)

**A bare server rule is documented.** Earlier versions of this lesson said this was unconfirmed. It is now confirmed. `mcp__puppeteer` matches any tool of the `puppeteer` server. `mcp__puppeteer__*` is the same thing in wildcard form. `mcp__puppeteer__puppeteer_navigate` matches one tool. An allow rule for an MCP tool must have **no specifier** (nothing in parentheses). An allow rule with parentheses matches no call. ([permissions](https://code.claude.com/docs/en/permissions))

**How the server name is written in a rule.** Rules use a cleaned-up form of the name. A character such as `.` or a space becomes `_`. So a server named `my.server` is written `mcp__my_server__*`. Plugin servers use `mcp__plugin_my-plugin_database-tools__*`. A server name that contains `__` or ends in `_` must use the wildcard form, for example `mcp__reports__v2__*`. Also note: a deny or ask rule written `mcp__reports` would also cover a server named `reports__v2`. ([permissions](https://code.claude.com/docs/en/permissions))

**Limiting by argument: what can and cannot be said.**

- For built-in tools, a rule can name a parameter: `Tool(param:value)`. It works in deny and ask rules, on one top-level scalar parameter, with exact match unless you use `*`. A parameter that is omitted never matches. Only one parameter per rule. ([permissions](https://code.claude.com/docs/en/permissions))
- For an MCP tool, the permissions page says only this: a settings-file `mcp__` rule with parentheses is skipped, and to match a parameter you pass a deny rule with `--disallowedTools`. ([permissions](https://code.claude.com/docs/en/permissions))
- `--disallowedTools` takes space-separated rules, for example `"Bash(git log *)" "Bash(git diff *)" "Edit"`. A bare `"mcp__*"` removes every MCP tool. ([cli](https://code.claude.com/docs/en/cli-reference))
- **Not verified:** the docs give no worked example of an MCP parameter rule and do not show its exact syntax. So this lesson does not invent one. Use layered limits instead: a `deny` rule for whole tools, plus a hook (3.13) that checks arguments. A hook handler's `if` field is a documented narrower filter, but its MCP argument syntax is also unverified (3.13).
- To see the parameter names Claude actually sends, run `claude -p "<prompt>" --output-format stream-json --verbose` and read `input` in the `tool_use` block. ([permissions](https://code.claude.com/docs/en/permissions))

**Hints a server author can set.** A tool can carry `_meta["anthropic/requiresUserInteraction"]: true`. Claude Code then prompts on every call, even in `acceptEdits`, `auto` and `bypassPermissions` modes. In `dontAsk` mode and in `-p` runs the call is denied. The tool annotations `readOnlyHint` and `idempotentHint` let Claude Code repeat a pending call once after a dropped connection (HTTP servers), and read-only calls run in parallel. ([mcp](https://code.claude.com/docs/en/mcp))

### 3.9 Resources and prompts in Claude Code (added 2026-11, deepening)

In 5.1 you learned that a server can offer **resources** (data, like a file) and **prompts** (ready-made message templates), not only tools. Claude Code surfaces both. ([mcp](https://code.claude.com/docs/en/mcp))

**Resources with `@`.** Type `@` and Claude Code lists resources from all connected servers next to your files. The paths can be fuzzy-searched. The format is `@server:protocol://resource/path`. The page's examples: `Can you analyze @github:issue://123 and suggest a fix?` and `Compare @postgres:schema://users with @docs:file://database/user-model`. The referenced resource is fetched and attached automatically. With `claude -p`, a resource mention stays plain text. Claude Code also has tools to list and read MCP resources when the server supports them. ([mcp](https://code.claude.com/docs/en/mcp))

Two limits:

- **MCP Apps UI resources** (a `ui://` URI or media type `text/html;profile=mcp-app`) do not appear in `@` suggestions or in the resource-list tool. A server that offers only UI resources shows an empty resource list. Reading one by URI still works. ([mcp](https://code.claude.com/docs/en/mcp))
- **To stop resource reads**, deny the `ReadMcpResourceTool` tool. A deny rule on a server's skills, `Skill(mcp__docs__*)`, does not stop normal resource reads. ([mcp](https://code.claude.com/docs/en/mcp))

**Prompts as slash commands.** Type `/` and the server's prompts are listed as `/servername:promptname (MCP)`. The form `/mcp__servername__promptname` also runs one. Arguments follow the command, separated by spaces, and each whitespace-separated word is one argument: `/mcp__github__pr_review 456` and `/mcp__jira__create_issue login-bug high`. In the `mcp__` form, any character in the server name outside `A-Z a-z 0-9 _ -` becomes `_`. The prompt name is used exactly as the server declares it. The result of the prompt is injected straight into the conversation. A server named `anthropic-skills` has its prompts hidden because the name is reserved. Its tools still work. ([mcp](https://code.claude.com/docs/en/mcp))

**Skills over MCP (Emerging, public beta, Claude Code 2.1.331 or later).** A server can provide skills named `<server>:<skill>`, for example `/docs:pdf report.pdf`. **Requirements:** Claude Code 2.1.331 or later, "a Fable model, or Claude Opus 4.8, Sonnet 5, Haiku 5.5, or later, and a direct connection to Anthropic with feature flag fetching on". Not supported: cloud sessions, `claude -p`, the Agent SDK, GitHub Actions, a custom `ANTHROPIC_BASE_URL`, `apiKeyHelper`, `ANTHROPIC_AUTH_TOKEN`, and organisations with a setting such as HIPAA or zero data retention. On Team or Enterprise `/login` they are off until the organisation turns them on. In an unsupported setup, MCP skills are not available. If skills are missing, check the supported setups, approval and the `claude --debug=mcp` log. The page's troubleshooting table also lists messages such as `scan of this skill has no result yet` and `scan cannot take it`. The `Skill(mcp__docs__*)` allow rule goes in user or managed settings and does not work for `.mcp.json` servers, connectors or plugin servers. Servers can change skills at any time. On scanning, the page says: "Anthropic scans skills from some connectors" (third-party Directory connectors you add on claude.ai, and custom connectors while an Enterprise organization keeps **Skill and plugin security scanning** on), and for those "a version loads only after it passes the scan". It also says: "Anthropic doesn't scan skills from other connectors or servers, including Directory servers added with `claude mcp add`." Rules: `Skill(mcp__docs__*)` for all of a server's skills, `Skill(docs:pdf)` for one, and a deny of `mcp__docs` blocks both the server's skills and tools. ([mcp](https://code.claude.com/docs/en/mcp))

### 3.10 Tool search: why many tools cost context (added 2026-11, deepening)

Every tool has a **definition**: its name, description and input schema. The model must read definitions to choose a tool. Many servers with many tools could fill the **context window** (the amount of text the model can read at once, from earlier topics). **Tool search** solves this. It is on by default. Tool definitions are **deferred**, which means not loaded until Claude needs them. At session start only tool names and server instructions load. There is no fixed cap on tools per server. The practical limit is the context window. ([mcp](https://code.claude.com/docs/en/mcp))

The `ENABLE_TOOL_SEARCH` environment variable controls it. ([mcp](https://code.claude.com/docs/en/mcp))

| Value | Meaning |
|---|---|
| unset | All MCP tools deferred. They are loaded upfront on models earlier than Opus 4 / Sonnet 4, earlier Agent Platform models, and Foundry on Azure |
| `true` | Deferred, with the same fallbacks |
| `auto` | Threshold mode. Tools load upfront while their definitions total under 10% of the context window. Tool search turns on at 10% or more |
| `auto:N` | Same, with your own percent from 0 to 100, for example `auto:5` |
| `false` | All tools loaded upfront |

You can also set it in the `env` field of `settings.json`. ([mcp](https://code.claude.com/docs/en/mcp))

More controls:

- `{"permissions": {"deny": ["ToolSearch"]}}` disables the ToolSearch tool, and MCP tools then load upfront. `CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS` keeps tool search off, and `ENABLE_TOOL_SEARCH` cannot override it. ([mcp](https://code.claude.com/docs/en/mcp))
- A per-server `"alwaysLoad": true` loads that server's tools upfront whatever `ENABLE_TOOL_SEARCH` says. Startup then waits for that server's tools, capped at the standard 5-second connect timeout. `"alwaysLoad": false` keeps all of the server's tools deferred (2.1.287 or later). A server author can set `_meta["anthropic/alwaysLoad"]` on a tool. ([mcp](https://code.claude.com/docs/en/mcp))
- Length limits: server instructions and upfront tool descriptions are cut at 4,096 characters. Descriptions of tools loaded through tool search are cut at 16,384. `CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH` (2.1.280 or later) changes both. ([mcp](https://code.claude.com/docs/en/mcp))
- `/context` shows what fills the context window by category, MCP tools included. Deferred tools are labelled `(deferred)` or `(loaded on-demand)`. ([debug](https://code.claude.com/docs/en/debug-your-config), [mcp](https://code.claude.com/docs/en/mcp))
- Behind an `ANTHROPIC_BASE_URL` gateway, the gateway must forward `defer_loading` tool fields and `tool_reference` blocks. An error that names them is the symptom. On 2.1.305 or later, Claude Code can retry without tool search after a 400 or 422. ([mcp](https://code.claude.com/docs/en/mcp))

### 3.11 Logging in to a remote server (user side) (added 2026-11, deepening)

**OAuth** is a standard way to let a program act for you on another service without handing it your password. Here you only use it as a user. Building the server side is topic 5.6.

A remote server needs authentication when it answers `401 Unauthorized` or `403 Forbidden`. The flow: add the server, for example `claude mcp add --transport http sentry https://mcp.sentry.dev/mcp`, then open `/mcp` and follow the browser steps. From a shell, use `claude mcp login <name>`. Over SSH add `--no-browser`: it prints a URL, and you paste the full redirect URL back. This needs an interactive terminal (`ssh -t`). `claude mcp logout <name>` clears stored OAuth credentials. ([mcp](https://code.claude.com/docs/en/mcp))

Things to know:

- **A manual header blocks OAuth.** If you set an `Authorization` header, or a `headersHelper` returns one, that is the credential and Claude Code does not fall back to OAuth. A rejected manual header shows as a failed connection, not "needs authentication". ([mcp](https://code.claude.com/docs/en/mcp))
- **Refresh and removal.** Tokens refresh automatically when the stored login has a refresh token. `claude mcp remove` deletes stored tokens and the client registration locally but does **not** revoke them at the authorization server. Run `claude mcp logout <name>` first. `/mcp` also has "Clear authentication" and **Re-authenticate**. ([mcp](https://code.claude.com/docs/en/mcp))
- **No dynamic client registration.** Some servers give "Incompatible auth server: does not support dynamic client registration". Register an OAuth app with the service, then give Claude Code the client details (Part 6). The redirect URI has the form `http://localhost:PORT/callback`. `--callback-port` alone fixes the port. `claude mcp get <name>` shows whether credentials are configured. Servers that use CIMD are discovered automatically. ([mcp](https://code.claude.com/docs/en/mcp))
- **Secret handling.** `--client-secret` prompts with masked input. The `MCP_CLIENT_SECRET` environment variable skips the prompt. The secret is stored in the keychain or credentials file, and can only be set when you add the server. ([mcp](https://code.claude.com/docs/en/mcp))
- **Discovery and scopes.** `oauth.authServerMetadataUrl` (must be `https://`) overrides discovery. The default is RFC 9728 `/.well-known/oauth-protected-resource`, then RFC 8414 `/.well-known/oauth-authorization-server`. `oauth.scopes` (one space-separated string) pins the scopes requested. A 403 `insufficient_scope` gives a `needs additional permissions` message and the server shows as needing authentication. Add the scope to `oauth.scopes` and re-authenticate. ([mcp](https://code.claude.com/docs/en/mcp))
- **`headersHelper`.** A command that prints a JSON object of string headers. It runs at each connection with a 10-second limit, and its output overrides static `headers`. On a 401 or 403 it runs again and the call is retried once. It gets the variables `CLAUDE_CODE_MCP_SERVER_NAME` and `CLAUDE_CODE_MCP_SERVER_URL`. For project `.mcp.json` and local-scope servers it runs only after you accept the folder trust dialog. For project and plugin servers, environment variables whose names contain TOKEN, SECRET, PASSWORD, KEY or AUTH are removed. ([mcp](https://code.claude.com/docs/en/mcp))
- **Anthropic-hosted connectors.** Microsoft 365, Gmail and Google Calendar do not support local OAuth. The error text contains `is Anthropic-hosted and doesn't support local OAuth`. Connect them at claude.ai/customize/connectors instead. ([mcp](https://code.claude.com/docs/en/mcp))

### 3.12 Other hosts' config shapes and `claude mcp serve` (added 2026-11, deepening)

**Moving config from another host.** A config written for Claude Desktop, Cursor or other clients usually has an `mcpServers` block. Convert one entry with `claude mcp add-json example '{"command":"npx","args":["-y","@example/mcp-server"]}'`. A `url` entry needs `"type": "http"`, `"sse"` or `"ws"`, or it is read as stdio. VS Code's `mcp.json` uses a top-level `servers` key. Claude Code needs `mcpServers` in `.mcp.json` at the repository root (not inside `.claude/`), and `settings.json` does not read an `mcpServers` key. ([mcp](https://code.claude.com/docs/en/mcp), [debug](https://code.claude.com/docs/en/debug-your-config))

Two more import routes. `claude mcp add-from-claude-desktop` imports interactively (macOS and WSL only). Names may contain only letters, numbers, hyphens and underscores, and a duplicate gets a numeric suffix such as `server_1`. `cat server.json | claude mcp add-json <name> -` pipes JSON in (2.1.327 or later). ([mcp](https://code.claude.com/docs/en/mcp))

**Claude Code as a server.** `claude mcp serve` runs Claude Code itself as a stdio MCP server. It prints nothing on start, so a silent, blocked terminal means it is running. A Claude Desktop config for it: `{"mcpServers":{"claude-code":{"type":"stdio","command":"claude","args":["mcp","serve"],"env":{}}}}`. If the command is not found you get `spawn claude ENOENT`: use the full path from `which claude`. It exposes only Claude Code's tools, so the client must do its own per-call confirmation. ([mcp](https://code.claude.com/docs/en/mcp))

### 3.13 Hook matchers on MCP tools (added 2026-11, deepening)

A **hook** (4.4) is a command that Claude Code runs at set moments. Where hooks live: there is no standalone hooks file for project or user config. You define hooks under a top-level `"hooks"` key in `settings.json`, keyed by event name. Only plugins load a separate `hooks/hooks.json`. ([debug](https://code.claude.com/docs/en/debug-your-config)) MCP tools appear as ordinary tools in the events `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest` and `PermissionDenied`. They are named `mcp__<server>__<tool>`, and the hook's **matcher** is tested against `tool_name`. ([hooks](https://code.claude.com/docs/en/hooks))

How a matcher is read: ([hooks](https://code.claude.com/docs/en/hooks), [debug](https://code.claude.com/docs/en/debug-your-config))

- If it holds only letters, digits, `_`, `-`, spaces, `,` and `|`, it is an **exact string** (or a list split on `|` or `,`).
- If it holds any other character, it is an unanchored JavaScript **regular expression** (a pattern language for text).
- Matching is case-sensitive.

So `mcp__memory` alone is exact and matches **no tool**. `mcp__memory__.*` matches all of that server's tools. `mcp__.*__write.*` matches any tool starting `write` from any server. Plugin servers use `mcp__plugin_<plugin-name>_<server-name>__<tool>`, so a matcher on the bare server key never fires. Use `mcp__plugin_my-plugin_db__.*`. ([hooks](https://code.claude.com/docs/en/hooks))

**The trap.** `mcp__memory` with no `.*` matches nothing in a hook. As a permission rule, the same text matches the whole server (3.8). Both facts are documented. Mixing them up is an easy mistake.

What a hook can decide: ([hooks](https://code.claude.com/docs/en/hooks), [permissions](https://code.claude.com/docs/en/permissions))

- It can deny with `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"..."}}`.
- Exit 0 with no output continues through the normal permission flow.
- A hook that returns `"allow"` does **not** override deny or ask rules. A tool marked `anthropic/requiresUserInteraction` still prompts.
- A hook that exits 2 blocks the call before permission rules are evaluated.
- **Not verified:** the full PreToolUse output schema and the complete list of `permissionDecision` values. The brief read only part of the hooks page.

**A narrower filter: the `if` field.** A hook handler can carry an `if` field. It "uses permission rule syntax to match against the tool name and arguments together", for example `"Bash(git *)"`. It is evaluated only on `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, `PermissionDenied` and `PreSkillShellCommand`. On other events a hook with `if` set does not run. For MCP tools the hooks page says: "Use the same scoped tool name in a handler's `if` field." ([hooks](https://code.claude.com/docs/en/hooks)) **Unverified:** the page shows no `if` example with an MCP tool or an MCP parameter. Every `if` value it shows is a built-in tool. So the MCP argument syntax inside `if` is not confirmed here and is not invented. The permissions page says settings-file `mcp__` rules with parentheses are skipped. Whether that applies to a hook's `if` is not stated. ([hooks](https://code.claude.com/docs/en/hooks), [permissions](https://code.claude.com/docs/en/permissions))

A hook can also call an MCP tool directly with a handler of `type: "mcp_tool"` (fields `server`, `tool`, `input`, with `${tool_input.file_path}` substitution). An `isError: true` result is a non-blocking error unless `onFailure: "block"` is set. ([hooks](https://code.claude.com/docs/en/hooks))

### 3.14 Managed MCP policy (added 2026-11, deepening)

In a company, an administrator can control which servers load. By default anyone can connect any server. There are three mechanisms. ([managed-mcp](https://code.claude.com/docs/en/managed-mcp))

| Mechanism | Effect |
|---|---|
| `managed-mcp.json` | Exclusive control. Only its servers, `managedMcpServers` servers and a few built-ins load |
| `managedMcpServers` in managed settings (2.1.259+) | Gives every user some remote servers. Users keep their own |
| `allowedMcpServers` / `deniedMcpServers` | Filter what may load |

- **File paths.** macOS `/Library/Application Support/ClaudeCode/managed-mcp.json`. Linux and WSL `/etc/claude-code/managed-mcp.json`. Windows `C:\Program Files\ClaudeCode\managed-mcp.json`. Same format as `.mcp.json`. It cannot be delivered through server-managed settings. An empty `{"mcpServers": {}}` disables MCP (except servers that load under exclusive control). ([managed-mcp](https://code.claude.com/docs/en/managed-mcp))
- **Entry keys.** `serverUrl` (a URL, `*` wildcards allowed). `serverCommand` (the exact array of command and arguments, such as `["npx", "-y", "server"]`; `env` is not compared). `serverName` (exact label; not a security control, because users choose the name). ([managed-mcp](https://code.claude.com/docs/en/managed-mcp))
- **Rules of evaluation.** Unset `allowedMcpServers` means all allowed. `[]` means none allowed. The denylist always wins: "Nothing overrides a denylist match". With `allowManagedMcpServersOnly: true` (managed source only), user and project allowlists are ignored, and denylists still merge from every scope. ([managed-mcp](https://code.claude.com/docs/en/managed-mcp))
- **Once an allowlist has a `serverUrl` entry**, remote servers must match a URL. Once it has a `serverCommand` entry, stdio servers must match a command, and a `serverName` match no longer counts. The reverse also holds: a `serverName` match counts for a server only when the list has no entry of that server's own kind. So a list with only `serverUrl` entries blocks every stdio server (the page's "URL-only allowlist" example: "Blocked: no name or command entries to match"). URL patterns: `https://mcp.example.com/*` (port 443 only), `https://mcp.example.com:*/*` (any port). ([managed-mcp](https://code.claude.com/docs/en/managed-mcp))
- **What users see.** `Cannot add MCP server: enterprise MCP configuration is active and has exclusive control over MCP servers`. `Cannot add MCP server "<name>": server is explicitly blocked by enterprise policy`. `Cannot add MCP server "<name>": not allowed by enterprise policy`. A blocked server that was already configured silently disappears from `/mcp` and `claude mcp list`. A reconnect gives `MCP server <name> is blocked by enterprise managed policy`. With `--mcp-config` under `managed-mcp.json`: `You cannot dynamically configure MCP servers when an enterprise MCP config is present`. ([managed-mcp](https://code.claude.com/docs/en/managed-mcp))
- **Checking it.** `claude mcp list` should show only managed servers. Look at `/status` and the `MCP config diagnostics` section. Set `OTEL_LOG_TOOL_DETAILS=1` to record MCP server and tool names in OpenTelemetry events. ([managed-mcp](https://code.claude.com/docs/en/managed-mcp))
- **claude.ai connectors.** Switch them off with `"disableClaudeAiConnectors": true` or `ENABLE_CLAUDEAI_MCP_SERVERS=false claude`. Block one with `deniedMcpServers`, for example `{ "serverName": "claude.ai Slack" }`. They load only with a claude.ai subscription login (not with `ANTHROPIC_API_KEY`, Bedrock and so on). Their tools are named `mcp__claude_ai_<server>__<tool>`. ([mcp](https://code.claude.com/docs/en/mcp), [permissions](https://code.claude.com/docs/en/permissions))

You cannot test this without administrator rights, so read it and practise the syntax only on paper or in a throwaway virtual machine. ([managed-mcp](https://code.claude.com/docs/en/managed-mcp))

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A["claude mcp add  (or edit .mcp.json)"] --> B["Entry stored by scope:<br/>local / user in ~/.claude.json<br/>project in .mcp.json"]
    B --> C["Session starts: for each server name,<br/>the winning scope's entry is used"]
    C --> D{"Project-scoped and<br/>not yet approved?"}
    D -- "interactive session" --> E["Ask the user to approve"]
    D -- "no, or claude -p / Agent SDK" --> F["Expand ${VAR} values"]
    E --> F
    F --> G["Connect: start the stdio process,<br/>or open the http connection"]
    G -- "fails" --> X["Status other than Connected<br/>(see the status table)"]
    G -- "ok" --> H["Tools registered as mcp__server__tool"]
    H --> I["Bare deny rules remove tools<br/>from Claude's context"]
    I --> J["Claude asks to call a tool"]
    J --> K{"Permission check:<br/>deny, then ask, then allow"}
    K -- "deny" --> L["Blocked"]
    K -- "ask" --> M["Prompt the user"]
    K -- "allow" --> N["Call sent to the server,<br/>result returned to Claude"]
    M --> N
```

### Step by step

1. **You add the server.** `claude mcp add` writes an entry. The scope decides the file: `~/.claude.json` for local and user scope, `.mcp.json` in the project root for project scope. ([mcp](https://code.claude.com/docs/en/mcp))
2. **Claude Code picks one entry per name.** If the same name exists in several scopes, the order is local, project, user, plugin servers, claude.ai connectors. The winner is used whole. ([mcp](https://code.claude.com/docs/en/mcp))
3. **Project servers wait for approval.** In an interactive session a new `.mcp.json` server needs your approval. `claude -p` and Agent SDK runs skip this step. You can keep a project server out with `disabledMcpjsonServers` in settings. ([mcp](https://code.claude.com/docs/en/mcp))
4. **Variables are expanded.** In `.mcp.json`, `${VAR}` and `${VAR:-default}` are replaced in `command`, `args`, `env`, `url` and `headers`. If a variable is unset and has no default, the server still loads with the literal text `${VAR}`, and `claude mcp list` warns you. ([mcp](https://code.claude.com/docs/en/mcp))
5. **Claude Code connects.** A first connection that fails with a transient (temporary) error is retried up to three times. The startup timeout can be set with the `MCP_TIMEOUT` environment variable, for example `MCP_TIMEOUT=10000 claude` for 10 seconds. ([mcp](https://code.claude.com/docs/en/mcp))
6. **The server's tools are registered.** Each gets the name `mcp__<server>__<tool>`. Two kinds of tool are left out: one whose full name is longer than 128 characters, and one with an invalid input schema. The server's other tools stay. For an invalid schema, the reason is written to the server's log and Claude is told which tools were excluded and why. A tool over 128 characters is still listed in `/mcp`, but Claude cannot call it. ([mcp](https://code.claude.com/docs/en/mcp))
7. **Deny rules trim the list.** A bare-name or glob deny rule removes the matching tools from Claude's context. ([permissions](https://code.claude.com/docs/en/permissions))
8. **Claude asks to call a tool.** This is the same `tool_use` request you handled by hand in 2.2. Claude Code, not the model, now checks the rules: deny, then ask, then allow, first match wins. ([permissions](https://code.claude.com/docs/en/permissions))
9. **The call runs.** `MCP_TOOL_TIMEOUT` caps how long a tool call may take. A per-server `"timeout"` value in milliseconds in the `.mcp.json` entry overrides it. ([mcp](https://code.claude.com/docs/en/mcp))
10. **The result is size-checked.** Claude Code warns when a result is above 10,000 tokens. The default maximum is 25,000 tokens, adjustable with `MAX_MCP_OUTPUT_TOKENS`. A result over the limit is saved to a file under `~/.claude/projects/` and Claude receives a message with the file path instead. Text results over 50,000 characters are also saved to a file. ([mcp](https://code.claude.com/docs/en/mcp))
11. **Dropped connections are retried.** If a remote server drops, Claude Code retries up to five times with exponential backoff (waiting longer each time). ([mcp](https://code.claude.com/docs/en/mcp))

### The status table

`claude mcp list` (or, for Rejected, `claude mcp get <name>`) shows one of these statuses for each server. The status text is quoted from the docs. The "what to do" column combines the docs with the content team's fix order. ([mcp](https://code.claude.com/docs/en/mcp))

| Status | What it tells you | What to do |
|---|---|---|
| `✔ Connected` | The server is reachable | Nothing |
| `! Needs authentication` | A remote server wants you to log in | `claude mcp login <name>`, or authenticate in `/mcp` |
| `✘ Failed to connect` | The process did not start or the URL did not answer | Follow the fix loop below |
| `⏸ Pending approval (run claude to approve)` | A project-scoped server you have not approved yet | Start `claude` in the project and approve it |
| `✘ Rejected (see disabledMcpjsonServers in settings)` (shown only by `claude mcp get <name>`, not `claude mcp list`) | The server is listed in `disabledMcpjsonServers` | Check that setting. `claude mcp reset-project-choices` resets your project approval choices |
| `⊘ Disabled for this project (re-enable via /mcp)` | Someone switched it off in `/mcp`. This is stored per project in `disabledMcpServers` in `~/.claude.json` | Switch it back on in `/mcp` |
| `✘ Blocked by enterprise managed policy` | This status comes from an organisation policy | Ask your administrator. Servers blocked by an allowlist, a denylist or another restriction in managed MCP configuration do **not** show this status: they are hidden from both `claude mcp list` and `claude mcp get` (see 3.14). ([mcp](https://code.claude.com/docs/en/mcp)) |

### The fix loop

This order is the content team's advice, not a procedure from the docs. Each step is cheaper than the next, so do them in order.

1. `claude mcp list` — read the status.
2. `claude mcp get <name>` — read the stored entry. Is the command, URL or scope what you meant?
3. Run the server's command by hand in a terminal. Does it start, or does it print an error?
4. Run the Inspector in `--cli` mode with `--method tools/list` against the same command. Does the server answer outside Claude Code?
5. Start Claude Code with `claude --debug-file /tmp/claude-debug.log` and read the log.

**Deeper debugging (added 2026-11, deepening).** These come from the docs, not from the content team's order. ([debug](https://code.claude.com/docs/en/debug-your-config), [cli](https://code.claude.com/docs/en/cli-reference))

- Relative paths in `command` or `args` resolve against the directory you launched from. Use absolute paths. `npx` and `uvx` found on PATH are fine.
- Connected but zero tools: select **Reconnect** in `/mcp`, then start `claude --debug=mcp` and read the server's stderr in `~/.claude/debug/<session-id>.txt`. This also answers the earlier question of where the log lives.
- `--debug='mcp,startup'` filters by category. The filter only binds when you write the `=`.
- `claude --safe-mode` starts with MCP servers and other customisations disabled. If the fault disappears, a server or setting is the cause.
- A `--mcp-debug` flag was not found in the docs. Use the forms above.

### Added steps in the flow (added 2026-11, deepening)

These sit inside the numbered steps above.

- **Between steps 6 and 7: deferral.** With tool search on, only tool names and server instructions are loaded. A tool's full definition is fetched when Claude needs it. `alwaysLoad` and `ENABLE_TOOL_SEARCH` change this per server or per session (3.10).
- **At step 5, for a remote server:** a `401` or `403` answer puts the server in `! Needs authentication`. OAuth login (3.11) or a header then lets it connect.
- **Before step 1 loads anything:** managed policy (3.14) can filter or replace the whole list. Blocked servers drop out silently.
- **At step 8, hooks run too:** a `PreToolUse` hook matching `mcp__<server>__<tool>` runs. Exit 2 blocks before rules are checked. A hook `allow` cannot override a deny rule (3.13).
- **Resources and prompts** enter separately: `@server:...` attaches a resource, `/mcp__server__prompt` injects a prompt result (3.9).

---

## 5. Small working example

We connect the **Everything** server. It is a reference test server, published as `@modelcontextprotocol/server-everything`, that offers prompts, resources and tools. It needs no account and no API key. ([servers repo](https://github.com/modelcontextprotocol/servers))

### Part 1 — connect and list (learning prototype)

```bash
# Add a local stdio server named "everything", local scope (the default)
claude mcp add --transport stdio everything \
  -- npx -y @modelcontextprotocol/server-everything

# List all servers with their health status
claude mcp list

# Show the stored entry for this one server
claude mcp get everything

# Later, to undo:
# claude mcp remove everything
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' stdio example (`claude mcp add --env AIRTABLE_API_KEY=YOUR_KEY --transport stdio airtable -- npx -y airtable-mcp-server`). What we changed: the server name, the package name, and we removed `--env` because this server needs no key. Source: [mcp](https://code.claude.com/docs/en/mcp), package name from the [servers repo](https://github.com/modelcontextprotocol/servers). The exact output of `claude mcp list` was not seen by the content team.

**What each important part does**

- `--transport stdio` says the server is a local process.
- `everything` is the name you chose. It becomes the `<server>` part of every tool name: `mcp__everything__<tool>`. ([mcp](https://code.claude.com/docs/en/mcp))
- `--` ends Claude Code's options. `npx -y @modelcontextprotocol/server-everything` is the server's command and is passed on unchanged. ([mcp](https://code.claude.com/docs/en/mcp))
- No `--scope` is given, so the scope is `local`: this project only, not shared. ([mcp](https://code.claude.com/docs/en/mcp)) This is the right choice while testing (content team's advice).
- `claude mcp list` should show `✔ Connected` beside the server. Any other status sends you to the table in section 4.

Now start `claude` in the same folder and type `/mcp`. Select the server, then select a tool. Write down the full name it shows. You need it for Part 2. ([mcp](https://code.claude.com/docs/en/mcp))

### Part 2 — limit which tools may run (learning prototype)

Put this in `.claude/settings.json`. Replace `REPLACE_WITH_TOOL_NAME` with one real tool name you read in `/mcp`. The brief for this lesson does not list the Everything server's tool names, so we do not print one here.

```json
{
  "permissions": {
    "allow": [
      "mcp__everything__*"
    ],
    "deny": [
      "mcp__everything__REPLACE_WITH_TOOL_NAME"
    ]
  }
}
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' deny sample (`"deny": ["mcp__*"]`) and the allow-glob form `mcp__puppeteer__*` quoted in the docs' prose. What we changed: the server name, and we combined an allow and a deny in one file. Source: [permissions](https://code.claude.com/docs/en/permissions)

**What each important part does**

- `"mcp__everything__*"` in `allow` lets every tool of the server named `everything` run without a prompt. It is valid because the glob comes after a literal `mcp__everything__` prefix. ([permissions](https://code.claude.com/docs/en/permissions))
- The `deny` entry is a bare tool name. Deny is checked before allow, and the first match wins, so this one tool is blocked even though the allow glob also matches it. ([permissions](https://code.claude.com/docs/en/permissions))
- Because the deny rule is a bare tool name, the tool is removed from Claude's context entirely. ([permissions](https://code.claude.com/docs/en/permissions))

**Prove it.** Ask Claude to call the denied tool by name, and check that it cannot. Then run `/permissions` and confirm both rules are listed with the file they came from. ([permissions](https://code.claude.com/docs/en/permissions)) A rule you have not seen refuse a call is not yet proven (content team's advice).

**Known weakness, left in on purpose:** allowing every tool and denying one is the loose way round. Section 6 shows the stricter way.

### Part 3 — inspect the server without Claude Code (learning prototype)

```bash
# Ask the server directly for its tool list, using the Inspector's CLI client
npx @modelcontextprotocol/inspector --cli \
  npx -y @modelcontextprotocol/server-everything \
  --method tools/list
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the Inspector docs' example (`npx @modelcontextprotocol/inspector --cli node path/to/server/index.js --method tools/list`). What we changed: the server command, from `node path/to/server/index.js` to the `npx` command used in Part 1. The basis for the `npx` form is the Inspector page's "Inspecting published servers" example, `npx -y @modelcontextprotocol/inspector npx @modelcontextprotocol/server-filesystem ~/Desktop`. The page shows that example in the web form. Joining it with `--cli --method tools/list` is a combination of two documented examples, not shown verbatim. If it fails, check the Inspector page for how to pass an `npx` server command. Source: [inspector](https://modelcontextprotocol.io/docs/tools/inspector)

**What each important part does**

- `--cli` picks the command-line client instead of the web page. ([inspector](https://modelcontextprotocol.io/docs/tools/inspector))
- The middle part is the server's own command, the same one Claude Code runs.
- `--method tools/list` sends the request that asks a server for its tools. ([inspector](https://modelcontextprotocol.io/docs/tools/inspector))
- The names you get back are the short tool names. Inside Claude Code each becomes `mcp__everything__<that name>`. ([mcp](https://code.claude.com/docs/en/mcp))

### Part 4 — see the context cost and exempt one server (learning prototype) (added 2026-11, deepening)

```bash
# Run /context inside a session before and after adding a server, to see the cost.
# Then make tool search switch on once definitions reach 5% of the context window:
ENABLE_TOOL_SEARCH=auto:5 claude
```

```json
{
  "mcpServers": {
    "core-tools": {
      "type": "http",
      "url": "https://mcp.example.com/mcp",
      "alwaysLoad": true
    }
  }
}
```

Not run by the content team — you will run and verify it in the lab.

Both snippets are unchanged from the docs (two separate snippets, shown together). The URL is an example and the server does not exist. Source: [mcp](https://code.claude.com/docs/en/mcp)

- `auto:5` is threshold mode with a custom percent. Below 5% the tools load upfront. At 5% or more they are deferred. ([mcp](https://code.claude.com/docs/en/mcp))
- `"alwaysLoad": true` keeps this one server's tools upfront whatever the variable says. The cost is that startup waits for the server, up to the 5-second connect timeout. ([mcp](https://code.claude.com/docs/en/mcp))
- Failure mode: behind a gateway that drops `defer_loading` or `tool_reference`, you get an error naming them. Set `ENABLE_TOOL_SEARCH=false` to test without tool search. ([mcp](https://code.claude.com/docs/en/mcp))
- **Try the new surfaces on the Everything server.** It is described as a test server with prompts, resources and tools. Type `@` to look for resources. Type `/` to look for prompts. The brief does not list its resource or prompt names, so read them from the menus. ([servers repo](https://github.com/modelcontextprotocol/servers), [mcp](https://code.claude.com/docs/en/mcp))

### Part 5 — a hook that watches MCP tools (learning prototype) (added 2026-11, deepening)

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "mcp__memory__.*",
        "hooks": [{ "type": "command", "command": "echo 'Memory operation initiated' >> ~/mcp-operations.log" }]
      },
      {
        "matcher": "mcp__.*__write.*",
        "hooks": [{ "type": "command", "command": "/home/user/scripts/validate-mcp-write.py" }]
      }
    ]
  }
}
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the hooks page: the two small `hooks` objects are put on single lines, and the content is identical. The script `validate-mcp-write.py` is the docs' example name and does not exist on your machine. Source: [hooks](https://code.claude.com/docs/en/hooks)

- `mcp__memory__.*` contains `.` and `*`, so it is a regex. It fires for every tool of the `memory` server.
- `mcp__.*__write.*` fires for any tool whose name starts with `write`, from any server.
- Test the trap: change the first matcher to `mcp__memory`. It becomes an exact string and fires for nothing. ([hooks](https://code.claude.com/docs/en/hooks))
- To make a hook block, have the script exit 2, or print the `permissionDecision: "deny"` JSON from 3.13.

### Part 6 — log in with a pre-registered OAuth app, and convert another host's config (learning prototype) (added 2026-11, deepening)

```bash
claude mcp add --transport http \
  --client-id your-client-id --client-secret --callback-port 8080 \
  my-server https://mcp.example.com/mcp

# Convert one entry from another host's config:
claude mcp add-json example '{"command":"npx","args":["-y","@example/mcp-server"]}'
```

Not run by the content team — you will run and verify it in the lab.

The first command is unchanged from the docs. The second is the docs' conversion example. Names, URL and client ID are placeholders. Source: [mcp](https://code.claude.com/docs/en/mcp)

- `--client-secret` with no value prompts for the secret with masked input. It is stored in the keychain or credentials file and can only be set now. ([mcp](https://code.claude.com/docs/en/mcp))
- `--callback-port 8080` fixes the port in the redirect URI `http://localhost:8080/callback`. Register that exact URI in the OAuth app. ([mcp](https://code.claude.com/docs/en/mcp))
- Check with `claude mcp get my-server`. It shows whether credentials are configured. Then run `claude mcp login my-server`. ([mcp](https://code.claude.com/docs/en/mcp))
- `add-json` takes the whole entry as JSON, so the command and its arguments sit inside the JSON and no `--` appears. ([mcp](https://code.claude.com/docs/en/mcp))

---

## 6. Real-world use

**Sharing a server with a team**

A team puts the server in project scope, so the entry lives in `.mcp.json` and travels with the repository. Secrets must not travel with it. So the file refers to environment variables (topic 1.6) instead of holding values. ([mcp](https://code.claude.com/docs/en/mcp))

```json
{
  "mcpServers": {
    "api-server": {
      "type": "http",
      "url": "${API_BASE_URL:-https://api.example.com}/mcp",
      "headers": {
        "Authorization": "Bearer ${API_KEY}"
      }
    }
  }
}
```

Label: **production-ready pattern** (the file shape is copied unchanged from the docs; the URL is an example and the server does not exist).

Not run by the content team — you will run and verify it in the lab.

Source: [mcp](https://code.claude.com/docs/en/mcp)

- `"type": "http"` is required. An entry with a `url` but no `type` is treated as stdio and skipped. ([mcp](https://code.claude.com/docs/en/mcp))
- `${API_BASE_URL:-https://api.example.com}` uses the variable if it is set, and the default after `:-` if it is not. ([mcp](https://code.claude.com/docs/en/mcp))
- `${API_KEY}` has no default. If a teammate has not set it, the server still loads, the header holds the literal text `${API_KEY}`, and `claude mcp list` warns. ([mcp](https://code.claude.com/docs/en/mcp))
- Some variable names are never sent to a remote server. In a remote server's `url` or `headers`, credential variables such as `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `AWS_BEARER_TOKEN_BEDROCK`, `HTTPS_PROXY` and `NPM_TOKEN` expand as empty. To confirm this happened, search the debug log for `never expanded toward a remote server`. ([mcp](https://code.claude.com/docs/en/mcp))

**Tight tool limits**

In production the allow list is narrow. Allow the read-only tools first and widen later (content team's advice). The docs' own example of a narrow allow is `mcp__github__get_*`, which allows only that server's `get_` tools. ([permissions](https://code.claude.com/docs/en/permissions)) Where no MCP tool should run at all, `"deny": ["mcp__*"]` blocks every one. ([permissions](https://code.claude.com/docs/en/permissions))

**Unattended runs**

Scripted runs (`claude -p`) and Agent SDK runs load project-scoped servers without the approval prompt. ([mcp](https://code.claude.com/docs/en/mcp)) So in a pipeline, the `.mcp.json` in the repository is trusted automatically. Review changes to that file as carefully as you review code (content team's advice).

**Trust**

This is the content team's advice; the Claude Code docs do not check third-party servers. A stdio server is code running on your machine with your rights. A remote server is another party that receives your prompts and data. Read a server's README and source before you add it. Practise with the Everything or Filesystem reference server, not with a server that holds real credentials.

**Vetting a third-party server (added 2026-11, deepening)**

What the docs say: "Verify you trust each server before connecting it. Servers that fetch external content can expose you to prompt injection risk." Anthropic encourages you to write your own servers or use providers you trust. It reviews connectors for the Anthropic Directory against listing criteria, but "does not security-audit or manage any MCP server". Reviewing `.mcp.json` does not show every server a session can load, because other scopes, claude.ai connectors and plugins add servers. ([mcp](https://code.claude.com/docs/en/mcp), [security](https://code.claude.com/docs/en/security))

The **MCP Registry** is a public list of servers. It is in preview ("Breaking changes or data resets may occur"). It holds `server.json` metadata: a name like `io.github.user/server-name`, where the package is (an npm name or a remote URL), and how to run it. It uses namespace authentication: reverse-DNS names tied to a verified GitHub account or domain, checked by GitHub, DNS or HTTP challenge. It leaves security scanning to npm, PyPI, Docker Hub and downstream aggregators. It does not host private servers and is not meant to be used directly by host apps. Claude Code has no built-in registry to browse. ([registry](https://modelcontextprotocol.io/registry/about), [managed-mcp](https://code.claude.com/docs/en/managed-mcp))

One documented control helps with version changes: a `serverCommand` allowlist entry needs the exact command and arguments. So a pinned command such as `["npx","-y","pkg@1.2.3"]` would match only that exact string. The docs show exact matching. They do not recommend pinning. ([managed-mcp](https://code.claude.com/docs/en/managed-mcp))

Content team's advice, not from the docs:

- Check who publishes it. A Registry namespace is a hint, not a security audit.
- Read the source and the tool descriptions. Tool descriptions are text the model reads, so a changed server can change behaviour after you approved it. Re-check after upgrades. (The docs say servers can change skills at any time.)
- Note what credentials it needs and whether it fetches external content (injection risk).
- Start at `--scope local`. Allow read-only tools first.
- For npm servers, pin a version (`pkg@1.2.3`) in the add command, and use a matching `serverCommand` allowlist entry.
- Run `/context` before and after adding a server to see its cost. With tool search on, the cost is mostly names and instructions.
- Not found in the docs: guidance on tool poisoning or rug pulls. The Security page has only a short MCP section. This lesson does not cover them.

**Managed policy in practice (added 2026-11, deepening)**

An organisation can restrict servers to an approved list with `allowManagedMcpServersOnly`. This is the docs' own combined example block, with one deny entry added from another example on the same page. ([managed-mcp](https://code.claude.com/docs/en/managed-mcp))

```json
{
  "allowManagedMcpServersOnly": true,
  "allowedMcpServers": [
    { "serverUrl": "https://api.githubcopilot.com/*" },
    { "serverUrl": "https://*.internal.example.com/*" }
  ],
  "deniedMcpServers": [
    { "serverName": "dangerous-server" }
  ]
}
```

Label: **learning prototype** (managed settings need administrator rights, so you can only read it).

Not run by the content team — you will run and verify it in the lab.

- Only remote servers whose URL matches an entry may load. The deny entry is by name. Names are chosen by users, so it is a weak control. The denylist wins in any case. ([managed-mcp](https://code.claude.com/docs/en/managed-mcp))
- The page's "How a server is evaluated" table says a stdio server is allowed by "A `serverCommand` entry. A `serverName` match counts only when the allowlist contains no `serverCommand` entries". So with this list, which holds only `serverUrl` entries, a stdio server with any command is **blocked**: there is no command or name entry to match. The page's "URL-only allowlist" example says the same. ([managed-mcp](https://code.claude.com/docs/en/managed-mcp))

**Operations**

- A slow server: raise the startup timeout with `MCP_TIMEOUT`, or cap slow calls with `MCP_TOOL_TIMEOUT` or a per-server `"timeout"`. ([mcp](https://code.claude.com/docs/en/mcp))
- A server that returns huge results: results count against the output limits in section 4, step 10. ([mcp](https://code.claude.com/docs/en/mcp))
- A server you want off for now: switch it off in `/mcp` rather than removing it. ([mcp](https://code.claude.com/docs/en/mcp))
- A server that failed or needs login mid-session: `/mcp reconnect all` retries failed or unauthenticated servers. It needs Claude Code 2.1.284 or later. ([mcp](https://code.claude.com/docs/en/mcp))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Permission rules match tool names, not behaviour.** A settings file skips any `mcp__` rule with parentheses, so you cannot write a per-argument rule there. The only documented route is a deny rule through `--disallowedTools`. ([permissions](https://code.claude.com/docs/en/permissions))
- **Allow cannot override deny.** If a deny glob covers a tool, no allow rule brings it back. ([permissions](https://code.claude.com/docs/en/permissions))
- **Some tools are left out.** A full name over 128 characters, or an invalid input schema, means Claude cannot call that tool. A tool with a long name is still listed in `/mcp`. For an invalid schema, Claude is told which tools were excluded and why, so you can ask it. A long server name makes this more likely, because the server name is part of the full name. ([mcp](https://code.claude.com/docs/en/mcp))
- **Results are capped.** Over the token or character limit, Claude gets a file path, not the data. ([mcp](https://code.claude.com/docs/en/mcp))
- **Same-name entries are not merged.** A local entry fully hides a project entry of the same name. ([mcp](https://code.claude.com/docs/en/mcp))
- **The ecosystem moves.** Reference servers for GitHub, Slack, PostgreSQL and others moved to an archive repository. A tutorial that names them may be out of date. ([servers repo](https://github.com/modelcontextprotocol/servers))

**Added limits (added 2026-11, deepening)**

- **No verified per-argument rule for MCP tools.** The docs say to use a deny rule through `--disallowedTools` and show no example. Use a hook for argument checks, and accept that its full output schema was not confirmed here. ([permissions](https://code.claude.com/docs/en/permissions))
- **A hook cannot grant what a rule denies.** A hook `allow` does not override deny or ask rules. ([hooks](https://code.claude.com/docs/en/hooks))
- **Hook matchers and permission rules read names differently.** `mcp__memory` is a whole-server permission rule but matches no tool in a hook. ([hooks](https://code.claude.com/docs/en/hooks), [permissions](https://code.claude.com/docs/en/permissions))
- **Tool search needs a recent model.** Opus 4, Sonnet 4 or Haiku 4.5 or later. Older models, and gateways that drop `defer_loading` or `tool_reference`, lose it. ([mcp](https://code.claude.com/docs/en/mcp))
- **Descriptions are cut.** Server instructions and upfront tool descriptions at 4,096 characters, tool-search descriptions at 16,384. A long, careful description may be truncated. ([mcp](https://code.claude.com/docs/en/mcp))
- **Resources over `-p` are plain text.** A resource mention is not fetched in `claude -p`. Skills over MCP are not supported in `claude -p`, the Agent SDK or GitHub Actions, and are public beta. ([mcp](https://code.claude.com/docs/en/mcp))
- **Skills over MCP need a narrow setup.** A recent model (Fable, or Opus 4.8, Sonnet 5, Haiku 5.5 or later), a direct connection to Anthropic with feature flag fetching on, and no custom `ANTHROPIC_BASE_URL`, `apiKeyHelper`, `ANTHROPIC_AUTH_TOKEN`, cloud session or HIPAA/ZDR organisation. On Team or Enterprise `/login` they stay off until the organisation turns them on. In an unsupported setup, MCP skills are not available; if they are missing, check the supported setups, approval and the `claude --debug=mcp` log. ([mcp](https://code.claude.com/docs/en/mcp))
- **Login limits.** `claude mcp login` needs an interactive terminal. `claude mcp remove` does not revoke tokens. Anthropic-hosted connectors (Microsoft 365, Gmail, Google Calendar) cannot use local OAuth. ([mcp](https://code.claude.com/docs/en/mcp))
- **claude.ai connectors need a subscription login.** They do not load with `ANTHROPIC_API_KEY`, Bedrock and similar. ([mcp](https://code.claude.com/docs/en/mcp))
- **Managed policy cannot be practised without admin rights.** Policy files sit in system paths. ([managed-mcp](https://code.claude.com/docs/en/managed-mcp))
- **The Registry is a preview and not for direct use by host apps.** It is also not a security audit. ([registry](https://modelcontextprotocol.io/registry/about))
- **`claude mcp serve` exposes Claude Code's own tools without extra confirmation.** The client must confirm each call. ([mcp](https://code.claude.com/docs/en/mcp))

**Alternatives and choices**

| Choice | Pick it when | Trade-off |
|---|---|---|
| `http` transport | The server is remote | Recommended. Needs a reachable URL, and often authentication ([mcp](https://code.claude.com/docs/en/mcp)) |
| `sse` transport | Only when a server offers nothing else | Deprecated ([mcp](https://code.claude.com/docs/en/mcp)) |
| `stdio` transport | The server runs on your machine | The server's code runs with your rights (content team's advice) |
| Local scope | You are testing | Nobody else gets it ([mcp](https://code.claude.com/docs/en/mcp)) |
| Project scope | The team needs the same server | Each person must approve it and set the same variables ([mcp](https://code.claude.com/docs/en/mcp)) |
| User scope | You want one server in all your projects | It is present in projects where it may not belong ([mcp](https://code.claude.com/docs/en/mcp)) |
| Inspector instead of `/mcp` | You need to know whether the server itself works | A second tool to install and learn; its newest modes are Emerging ([inspector](https://modelcontextprotocol.io/docs/tools/inspector)) |

**When not to connect a server**

- When you have not read what it does. This is the content team's advice: an unread stdio server is unread code with your rights.
- When you need only one of its tools and cannot limit the rest. Limit first with rules; if that is not enough, do not connect it.
- When the server holds real credentials and you are only practising. Use a reference server.

---

## 8. Common mistakes

**1. Leaving out the `--` separator**

- *How to spot it:* the add command fails, or the server's own arguments are read as Claude Code options.
- *How to fix it:* put `--` between Claude Code's options and the server command. Everything after it goes to the server unchanged. ([mcp](https://code.claude.com/docs/en/mcp))

**2. Putting the server name straight after `--env`**

- *How to spot it:* the server name is swallowed. `--env` takes several pairs, so the name is read as another pair.
- *How to fix it:* put another option between them, for example `--env KEY=value --transport stdio myserver`. ([mcp](https://code.claude.com/docs/en/mcp))

**3. A `url` with no `type`**

- *How to spot it:* the message `MCP server "<name>" has a "url" but no "type"; add "type": "http" (or "sse" / "ws") to this entry`. The entry was treated as stdio and skipped.
- *How to fix it:* add `"type": "http"`. ([mcp](https://code.claude.com/docs/en/mcp))

**4. Adding a name that already exists**

- *How to spot it:* a message such as `MCP server sentry already exists in local config`.
- *How to fix it:* `claude mcp remove <name>` first, or choose another name. Remember that the same name in another scope is allowed, but only the winning entry is used. ([mcp](https://code.claude.com/docs/en/mcp))

**5. An unset `${VAR}` in `.mcp.json`**

- *How to spot it:* `claude mcp list` warns, and the server gets the literal text `${VAR}`. A remote server then usually refuses the request.
- *How to fix it:* set the variable, or give it a default with `${VAR:-default}`. ([mcp](https://code.claude.com/docs/en/mcp))

**6. Using a credential variable in a remote URL or header**

- *How to spot it:* the header arrives empty. The debug log contains `never expanded toward a remote server`.
- *How to fix it:* use a different, dedicated variable name for that server's key. Get the log with `claude --debug-file /tmp/claude-debug.log`. ([mcp](https://code.claude.com/docs/en/mcp))

**7. A wrong command or package name**

- *How to spot it:* `✘ Failed to connect`. Running the same command by hand in a terminal also fails. The docs also quote the error `spawn claude ENOENT`, which means the command was not found on PATH; their fix for that case is to use the full path from `which claude`.
- *How to fix it:* correct the command in the entry. Use the fix loop in section 4. ([mcp](https://code.claude.com/docs/en/mcp))

**8. A typo in the tool name inside a rule**

- *How to spot it:* a tool you denied still runs, or a tool you allowed still prompts. One underscore instead of two is the usual cause.
- *How to fix it:* copy the full name from `/mcp`. Check the rule with `/permissions`. Then ask Claude to call the tool and watch the outcome. ([mcp](https://code.claude.com/docs/en/mcp), [permissions](https://code.claude.com/docs/en/permissions))

**9. An unanchored allow glob**

- *How to spot it:* you wrote `"allow": ["mcp__*"]` or `"allow": ["*"]` and every MCP tool still prompts. The rule was skipped and approves nothing.
- *How to fix it:* anchor it to one server: `mcp__<server>__*`. ([permissions](https://code.claude.com/docs/en/permissions))

**10. Expecting an allow to make an exception to a deny**

- *How to spot it:* you deny `mcp__*` and allow one tool, and that tool is still blocked.
- *How to fix it:* deny is checked first and the first match wins. Narrow the deny instead. ([permissions](https://code.claude.com/docs/en/permissions))

**11. An `mcp__` rule with parentheses in a settings file**

- *How to spot it:* the rule has no effect. It appears in the invalid-settings dialog and in `claude doctor` output.
- *How to fix it:* remove the parentheses, or pass a deny rule through `--disallowedTools`. ([permissions](https://code.claude.com/docs/en/permissions))

**12. Trying to limit tools with CLAUDE.md**

- *How to spot it:* CLAUDE.md says "never use tool X", and there is no rule in settings.
- *How to fix it:* write a deny rule. Rules are enforced by Claude Code; CLAUDE.md instructions do not change them. ([permissions](https://code.claude.com/docs/en/permissions))

**13. A tool the server has but Claude cannot see**

- *How to spot it:* the Inspector lists the tool, but Claude cannot call it or says it has no such tool. For a name over 128 characters the tool also appears in `/mcp`, so do not rule that cause out because `/mcp` lists it. (A bare deny rule removes the tool from Claude's context.)
- *How to fix it:* check three causes. A deny rule removed it. Its full name is over 128 characters: select the tool in `/mcp` to see its full name, then shorten the server name. Its input schema is invalid: ask Claude which tools were excluded and why, and read the server log. ([mcp](https://code.claude.com/docs/en/mcp), [permissions](https://code.claude.com/docs/en/permissions))

**14. `No such tool available` after resuming a session**

- *How to spot it:* that exact message, right after you resume.
- *How to fix it:* the resumed session called a tool whose server had not connected within 10 seconds. Check the server's status, and reconnect with `/mcp reconnect all`. ([mcp](https://code.claude.com/docs/en/mcp))

**15. A remote server that cannot complete login**

- *How to spot it:* the message "Incompatible auth server: does not support dynamic client registration".
- *How to fix it:* the server needs pre-configured OAuth credentials. Register an OAuth app, then add the server with `--client-id`, `--client-secret` and `--callback-port` (Part 6 and 3.11). Topic 5.6 covers the server side of authentication. ([mcp](https://code.claude.com/docs/en/mcp))

**16. A hook matcher that names only the server (added 2026-11, deepening)**

- *How to spot it:* the hook never fires. The matcher is `mcp__memory` or `mcp__brave-search`, with no `.*`. It holds only letters, digits, `_` and `-`, so it is read as an exact tool name.
- *How to fix it:* write `mcp__memory__.*`. For a plugin server use `mcp__plugin_<plugin-name>_<server-name>__.*`. ([hooks](https://code.claude.com/docs/en/hooks))

**17. An allow rule with parentheses for an MCP tool (added 2026-11, deepening)**

- *How to spot it:* the allow rule never matches, and the tool still prompts. Settings files also skip `mcp__` rules with parentheses and list them in `claude doctor`.
- *How to fix it:* write the allow rule with no specifier, such as `mcp__server__tool` or `mcp__server__*`. ([permissions](https://code.claude.com/docs/en/permissions))

**18. A server name with a dot, space or double underscore in a rule (added 2026-11, deepening)**

- *How to spot it:* the rule has no effect on a server named `my.server`.
- *How to fix it:* write the cleaned name: `mcp__my_server__*`. A name with `__` or a trailing `_` must use the wildcard form. Copy the full name from `/mcp`. ([permissions](https://code.claude.com/docs/en/permissions))

**19. A manual `Authorization` header on a server that uses OAuth (added 2026-11, deepening)**

- *How to spot it:* `✘ Failed to connect`, not `! Needs authentication`, after you set a header.
- *How to fix it:* a set header is used as the credential and there is no fallback to OAuth. Remove the header (or the `headersHelper`) and run `claude mcp login <name>`. ([mcp](https://code.claude.com/docs/en/mcp))

**20. Removing a server and thinking the login is revoked (added 2026-11, deepening)**

- *How to spot it:* you ran `claude mcp remove` and never ran logout.
- *How to fix it:* `claude mcp remove` deletes tokens locally but does not revoke them at the authorization server. Run `claude mcp logout <name>` first. ([mcp](https://code.claude.com/docs/en/mcp))

**21. A 403 that says `needs additional permissions` (added 2026-11, deepening)**

- *How to spot it:* a 403 `insufficient_scope` and a server shown as needing authentication.
- *How to fix it:* add the scope to `oauth.scopes` (one space-separated string) and re-authenticate. ([mcp](https://code.claude.com/docs/en/mcp))

**22. Config in the wrong place or the wrong key (added 2026-11, deepening)**

- *How to spot it:* the debug page's "Check common causes" table names two symptoms: "MCP servers in `.mcp.json` never load" (the file is under `.claude/`, or its servers sit under a top-level `servers` key as in VS Code's `mcp.json`) and "MCP servers added under `mcpServers` in `settings.json` never appear" (`settings.json` does not read an `mcpServers` key).
- *How to fix it:* put `mcpServers` in `.mcp.json` at the repository root. `settings.json` does not read an `mcpServers` key. ([mcp](https://code.claude.com/docs/en/mcp), [debug](https://code.claude.com/docs/en/debug-your-config))

**23. A relative path in `command` or `args` (added 2026-11, deepening)**

- *How to spot it:* `✘ Failed to connect` only when you start Claude Code from some folders.
- *How to fix it:* relative paths resolve against the launch directory. Use absolute paths. `npx` and `uvx` on PATH are fine. ([debug](https://code.claude.com/docs/en/debug-your-config))

**24. Tool search errors behind a gateway (added 2026-11, deepening)**

- *How to spot it:* with `ANTHROPIC_BASE_URL` set, an error that names `defer_loading` or `tool_reference` fields.
- *How to fix it:* make the gateway forward those fields, or set `ENABLE_TOOL_SEARCH=false`. On 2.1.305 or later Claude Code can retry without tool search after a 400 or 422. ([mcp](https://code.claude.com/docs/en/mcp))

**25. Prompt arguments split wrongly (added 2026-11, deepening)**

- *How to spot it:* an MCP prompt gets the wrong values when one argument has spaces.
- *How to fix it:* arguments are split on whitespace and each word is one token. Pass single-word values, as in `/mcp__jira__create_issue login-bug high`. ([mcp](https://code.claude.com/docs/en/mcp))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A teammate adds a server to `.mcp.json` and pushes it. You already have a local-scope server with the same name. Which entry does your session use, and are any fields combined? Then say what is different about how that `.mcp.json` server loads in an interactive session and in a `claude -p` run, and why that difference matters.
2. Your settings contain `"deny": ["mcp__*"]` and `"allow": ["mcp__github__get_*"]`. Can Claude call `mcp__github__get_issue`? Explain using the order in which rules are checked. Then rewrite the rules so that only the `get_` tools of that server may run, and say how you would prove it.
3. `claude mcp list` shows `✘ Failed to connect` for a stdio server. List the steps you take, in order, and say what each step rules in or out. Include the step that tells you whether the fault is in the server or in your Claude Code configuration.

Added 2026-11 (deepening):

4. You have 40 MCP tools across four servers and the context window fills fast. Say what tool search does by default, what `ENABLE_TOOL_SEARCH=auto:5` changes, and how `"alwaysLoad": true` differs. Then say how you would measure the cost before and after.
5. You want a hook to log every call to the `memory` server, and to block any `write` tool on any server. Write both matchers. Then explain why `mcp__memory` fails as a hook matcher but works as a permission rule, and why a hook that returns `allow` cannot rescue a tool you denied.
6. A remote server answers 401. Walk through the login from the user side. Then say what changes when the server has no dynamic client registration, why a manual `Authorization` header stops OAuth, and what you must run before `claude mcp remove` to revoke access. Finish with how you would vet a third-party server before adding it, and what a managed `allowedMcpServers` list adds.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Connect Claude Code to tools via MCP — https://code.claude.com/docs/en/mcp (first read in parts, then read through to its end on 2026-11-27; see resources.md section 8)
- Configure permissions — https://code.claude.com/docs/en/permissions
- MCP Inspector — https://modelcontextprotocol.io/docs/tools/inspector
- Reference servers repository — https://github.com/modelcontextprotocol/servers
- Claude Code changelog — https://code.claude.com/docs/en/changelog
- Optional, not opened by the brief: MCP debugging guide — https://modelcontextprotocol.io/docs/tools/debugging.md

Added 2026-11 (deepening), all from this topic's `resources.md`:

- Control MCP server access for your organization — https://code.claude.com/docs/en/managed-mcp
- Hooks reference (matcher patterns, matching MCP tools) — https://code.claude.com/docs/en/hooks
- Debug your configuration — https://code.claude.com/docs/en/debug-your-config
- Security — https://code.claude.com/docs/en/security
- The MCP Registry (about) — https://modelcontextprotocol.io/registry/about
- CLI reference — https://code.claude.com/docs/en/cli-reference

**Not verified in the brief — check in the lab before relying on it**

- No command in this lesson has been run. The exact output of `claude mcp list` and the look of the `/mcp` screens were not seen.
- The tool, resource and prompt names of the Everything server are not in the brief. Read them from `/mcp`, the `@` and `/` menus, or the Inspector.
- The Inspector command in Part 3 swaps the docs' `node path/to/server/index.js` for an `npx` server command. The page shows an `npx` server command in its web-form example, but not together with `--cli --method tools/list`. Keep the fallback advice if it fails.
- (Resolved) A bare `mcp__<server>` permission rule matching a whole server is now confirmed (3.8). The server log location is now given (`~/.claude/debug/<session-id>.txt` with `--debug=mcp`, 4). The earlier "not read" parts of the MCP page (tool search, OAuth, `@` resources, prompts, managed policy) are now taught in 3.9 to 3.14.
- A `--mcp-debug` flag was not found. Use `--debug=mcp` or `--debug-file`.
- A worked `--disallowedTools` example for an MCP tool parameter, and its exact syntax, is not shown on the permissions or CLI pages. Not taught as a recipe.
- Version-pinning guidance for MCP servers in official docs: none found. The pinning advice in section 6 is the content team's own.
- The errors page (for example `Extra inputs are not permitted`) was linked but not opened.
- The hooks page was read only in part. The full PreToolUse output schema and the full list of `permissionDecision` values (such as `ask` and `defer`) were not confirmed.
- The Security page has only a short MCP section. Tool poisoning and rug-pull guidance is not in it, so it is not covered.
- Managed policy cannot be tested without administrator rights.
- The Inspector's package version number was not shown on its page, and the MCP debugging guide was not opened.
