# 5.2 Cheat sheet: Using existing MCP servers

**What it is:** connect a finished MCP server to Claude Code with a config entry, list what it offers, limit which of its tools may run, and find the cause when it fails.

Maturity: `claude mcp add`, scopes, permission rules = **Established**. Inspector's newest modes (TUI, experimental feature) and the `sse` transport (deprecated) = **Emerging**. Third-party server set changes fast (several archived). The lesson marks its Part 1, Part 2, Part 3 and section 6 examples "Not run by the content team"; verify commands in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Host / client / server | Claude Code is the host; it talks to each server through a client |
| Transport | Channel messages travel over: `http`, `sse`, `stdio` |
| Scope | Where an entry is stored and who gets it: local, project, user |
| `--` separator | Before it: Claude Code options. After it: the server command, passed unchanged |
| `mcp__<server>__<tool>` | Full tool name Claude Code uses; what permission rules match |
| Allow / Ask / Deny | Rule lists: use without asking / prompt / block |
| Glob | Pattern where `*` means "anything" |
| MCP Inspector | `@modelcontextprotocol/inspector`: talks to a server directly, no Claude Code. Web, `--cli`, `--tui` clients |
| `.mcp.json` | Project-scope file in the project root, shared through version control |

## 2. How it works

```
claude mcp add (or edit .mcp.json)
  -> entry stored by scope (local/user: ~/.claude.json; project: .mcp.json)
  -> one entry per name wins: local > project > user > plugin > claude.ai connectors (whole entry, no merge)
  -> project server not approved? interactive: ask. claude -p / Agent SDK: no ask
  -> expand ${VAR} in command, args, env, url, headers
  -> connect (stdio process or http); fail = status other than Connected
  -> tools registered as mcp__server__tool; bare/glob deny rules remove tools from Claude's context
  -> Claude asks to call a tool -> check deny, then ask, then allow (first match wins)
  -> call runs (timeouts) -> result size-checked -> dropped remote retried
```

## 3. Syntax and commands

```text
claude mcp add --transport http <name> <url>
claude mcp add [options] <name> -- <command> [args...]
```
Options: `--transport/-t` (`http`,`sse`,`stdio`), `--header/-H`, `--env/-e KEY=value` (several), `--scope/-s` (`local` default, `project`, `user`).

```bash
claude mcp add --transport stdio everything \
  -- npx -y @modelcontextprotocol/server-everything
claude mcp list          # servers + health status
claude mcp get everything
claude mcp remove everything
```
Also: `claude mcp add-json <name> '<json>'` (`"type"`: `http`/`sse`/`ws`/`stdio`), `claude mcp login|logout <name>`, `claude mcp reset-project-choices`. In a session: `/mcp` (status, auth, toggle, shows full tool name), `/mcp reconnect all` (2.1.284+), `/permissions` (rules + source file).

```json
{ "mcpServers": { "api-server": {
    "type": "http",
    "url": "${API_BASE_URL:-https://api.example.com}/mcp",
    "headers": { "Authorization": "Bearer ${API_KEY}" } } } }
```

```json
{ "permissions": {
    "allow": [ "mcp__everything__*" ],
    "deny":  [ "mcp__everything__REPLACE_WITH_TOOL_NAME" ] } }
```
Settings files: `.claude/settings.json`, `.claude/settings.local.json`. Deny everything: `"deny": ["mcp__*"]`. Narrow allow: `mcp__github__get_*`.

```bash
npx @modelcontextprotocol/inspector --cli \
  npx -y @modelcontextprotocol/server-everything \
  --method tools/list
claude --debug-file /tmp/claude-debug.log
```
Plugin servers: `mcp__plugin_<plugin-name>_<server-name>__<tool-name>`.

## 4. Status table and fix loop

Statuses from `claude mcp list` (Rejected: `claude mcp get <name>` only):

| Status | Fix |
|---|---|
| `✔ Connected` | none |
| `! Needs authentication` | `claude mcp login <name>` or `/mcp` |
| `✘ Failed to connect` | fix loop |
| `⏸ Pending approval (run claude to approve)` | run `claude`, approve |
| `✘ Rejected (see disabledMcpjsonServers in settings)` (shown only by `claude mcp get`) | check `disabledMcpjsonServers` |
| `⊘ Disabled for this project (re-enable via /mcp)` | re-enable in `/mcp` |
| `✘ Blocked by enterprise managed policy` | ask admin (servers blocked by allow/denylists are hidden from `list`/`get` instead) |

Fix loop (content team's advice, not from docs): 1 `claude mcp list` -> 2 `claude mcp get <name>` -> 3 run command by hand -> 4 Inspector `--cli --method tools/list` (the dividing test) -> 5 `--debug-file` log.

## 5. Decision rules

- Use `http` when the server is remote; not `sse` (deprecated) unless nothing else is offered.
- Use `stdio` when the server runs on your machine; not for unread code (it runs with your rights).
- Use local scope when testing; not when the team needs it.
- Use project scope (`.mcp.json`) when the team needs the same server; not with secrets in the file (use `${VAR}`).
- Use user scope for one server in all your projects; not if it may not belong in some of them.
- Use the Inspector when you need to know if the server itself works; use `/mcp` for what Claude Code sees.
- Use a narrow allow (`mcp__server__get_*`) plus explicit deny for write tools; not allow-all-deny-one (loose way round).
- Use a deny rule (not CLAUDE.md) to limit tools; rules are enforced by Claude Code, not the model.
- Use `${VAR:-default}` for safe defaults like a base URL; not for secrets.
- Switch a server off in `/mcp` instead of removing it.
- Do not connect a server when you have not read it, cannot limit its tools, or it holds real credentials and you are only practising.

## 6. Common mistakes

- No `--` separator -> put `--` between options and server command.
- Server name right after `--env` -> put another option between (`--env KEY=value --transport stdio myserver`).
- `url` with no `type` (skipped as stdio) -> add `"type": "http"`.
- Name already exists -> `claude mcp remove <name>` or pick another name.
- Unset `${VAR}` (literal text sent, only a warning) -> set it or use `${VAR:-default}`.
- Credential var (e.g. `ANTHROPIC_API_KEY`) in remote url/header (expands empty) -> use a dedicated variable name.
- Wrong command/package (`✘ Failed to connect`; `spawn claude ENOENT`) -> fix entry; use full path from `which`.
- Typo in rule tool name (one underscore, not two) -> copy full name from `/mcp`, check `/permissions`, test with a call.
- Unanchored allow glob (`mcp__*`, `*`) skipped -> use `mcp__<server>__*`.
- Allow to except a deny -> deny wins; narrow the deny.
- `mcp__` rule with parentheses (skipped; seen in `claude doctor`) -> remove them, or deny via `--disallowedTools`.
- Tool in Inspector but Claude cannot call it or says no such tool -> deny rule removed it, name over 128 chars (still listed in `/mcp`; select it there to see the full name), or invalid input schema (Claude is told which tools were excluded and why; ask it).
- `No such tool available` after resume -> server not connected within 10 s; `/mcp reconnect all`.
- "does not support dynamic client registration" -> needs pre-configured OAuth credentials (topic 5.6).

## 7. Numbers and limits

Source: lesson.md section 4 / resources.md facts.
- Rule order: deny, then ask, then allow; first match wins.
- Scope precedence: local, project, user, plugin, claude.ai connectors; no field merge.
- Full tool name over 128 characters: tool left out.
- Output: warning above 10,000 tokens; default max 25,000 (`MAX_MCP_OUTPUT_TOKENS`); over-limit result saved under `~/.claude/projects/`; text results over 50,000 characters are also saved to a file.
- Retries: first connect (transient error) up to 3; dropped remote up to 5 with exponential backoff.
- Timeouts: `MCP_TIMEOUT=10000 claude` (startup, 10 s example); `MCP_TOOL_TIMEOUT`; per-server `"timeout"` in ms overrides it.
- Inspector needs Node.js 22.23.4+, 24.22.1+, or 26.12.1+. `/mcp reconnect all` needs Claude Code 2.1.284+. Latest listed: 2.1.332 (2026-11-25).

## 7b. Added 2026-11 (deepening): key new facts

Sources: lesson.md 3.8 to 3.14, resources.md facts 31-74.

**Rules for MCP tools**
- `mcp__srv` = whole server (permission rule); `mcp__srv__*` same; `mcp__srv__tool` one tool. Allow rules: no parentheses (matches nothing). Server name `my.server` -> `mcp__my_server__*`; name with `__` or trailing `_` -> wildcard form.
- Per-argument for MCP: docs say only "deny rule via `--disallowedTools`"; no worked example (not verified). `--disallowedTools "mcp__*"` removes all MCP tools. See sent args: `claude -p "<prompt>" --output-format stream-json --verbose`.
- Author hints: `_meta["anthropic/requiresUserInteraction"]` = always prompt; `readOnlyHint`/`idempotentHint` allow one retry after a drop.

**Resources and prompts**
- `@server:protocol://path` attaches a resource (plain text in `-p`). `ui://` resources not listed. Deny `ReadMcpResourceTool` to stop reads.
- `/server:prompt (MCP)` or `/mcp__server__prompt arg1 arg2` (split on whitespace). `anthropic-skills` prompts hidden. Skills over MCP: `/<server>:<skill>`, public beta, 2.1.331+, needs a recent model (Fable, Opus 4.8, Sonnet 5, Haiku 5.5 or later) and a direct Anthropic connection; not in `-p`/SDK/Actions, gateways, HIPAA/ZDR; off on Team/Enterprise until the org enables it.

**Tool search**
- On by default: only names + instructions load. `ENABLE_TOOL_SEARCH`: unset/`true` deferred; `auto` = upfront under 10% of context; `auto:N` custom; `false` all upfront. `"alwaysLoad": true|false` per server (false needs 2.1.287+). Deny `ToolSearch` = load upfront. Check with `/context`.
- Cut-offs: 4,096 chars (instructions, upfront descriptions), 16,384 (tool-search descriptions); `CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH` (2.1.280+).
- Gateway must forward `defer_loading` and `tool_reference`.

**Hooks**
- Matcher: only letters/digits/`_`/`-`/space/`,`/`|` = exact; otherwise regex. `mcp__memory` matches nothing; `mcp__memory__.*` matches the server; `mcp__.*__write.*`. Plugin: `mcp__plugin_<plugin>_<server>__.*`.
- Hooks go under the `"hooks"` key in `settings.json` (no standalone hooks file; only plugins load `hooks/hooks.json`). Handler `if` field uses permission-rule syntax on tool name + arguments; MCP argument syntax inside `if` is unverified.
- Hook `allow` never beats deny/ask rules; exit 2 blocks before rules. Trap: `mcp__memory` is whole-server as a permission rule, nothing as a hook matcher.

**OAuth (user side)**
- 401/403 -> `! Needs authentication`. `/mcp` or `claude mcp login <name>` (`--no-browser` over SSH); `logout` clears. Manual `Authorization`/`headersHelper` header = no OAuth fallback (shows as failed).
- No DCR: `claude mcp add --transport http --client-id ID --client-secret --callback-port 8080 name URL` (`MCP_CLIENT_SECRET` skips prompt; secret set at add time only). `oauth.scopes`, `oauth.authServerMetadataUrl` (https). `remove` does not revoke: run `logout` first.
- `headersHelper`: prints JSON headers, 10 s limit, retried once on 401/403.

**Other hosts**
- `add-json` converts `mcpServers` entries; `url` needs `type`. Claude Code reads `mcpServers` in `.mcp.json` at repo root (not VS Code `servers`, not `settings.json`, not inside `.claude/`). `add-from-claude-desktop` (macOS/WSL); `cat x.json | claude mcp add-json name -` (2.1.327+).
- `claude mcp serve`: Claude Code as a stdio server; silent on start; `spawn claude ENOENT` -> full path from `which claude`.

**Managed policy**
- `managed-mcp.json` (exclusive; macOS `/Library/Application Support/ClaudeCode/`, Linux/WSL `/etc/claude-code/`, Windows `C:\Program Files\ClaudeCode\`), `managedMcpServers` (2.1.259+), `allowedMcpServers`/`deniedMcpServers` with `serverUrl`, `serverCommand` (exact array), `serverName` (weak). Unset allow = all; `[]` = none; denylist always wins. `serverName` counts only when the list has no entry of the server's own kind, so a URL-only list blocks every stdio server. Blocked servers vanish silently from `/mcp` and `claude mcp list`. Connectors off: `disableClaudeAiConnectors` or `ENABLE_CLAUDEAI_MCP_SERVERS=false`.

**Vetting**
- Docs: verify trust; Anthropic does not security-audit servers; `.mcp.json` alone does not show all servers. Registry = preview, namespace-verified names, no scanning of its own. Pinning advice is team advice, not docs.

**More debugging**
- `claude --debug=mcp` -> `~/.claude/debug/<session-id>.txt`; `--debug='mcp,startup'` (needs `=`); `claude --safe-mode`; use absolute paths in `command`/`args`; connected but zero tools -> Reconnect in `/mcp`, then debug.
- Not verified: `--mcp-debug` flag, an MCP per-argument rule example, full hook output schema, tool-poisoning guidance.

## 8. Interview one-liners

1. **Share a server with every engineer?** Project scope: `.mcp.json` in the repo, `${VAR}` not secrets, `"type": "http"` for remote; each person approves once and sets variables. `claude -p` and Agent SDK skip approval, so review the file like code.
2. **Enforce read-only on a server?** Allow narrow (literal names or `mcp__server__get_*`), deny writes explicitly; Claude Code enforces, deny first. Inventory with Inspector first; prove by a refused call and `/permissions`. Limit: rules match names, not arguments.
3. **"Failed to connect" today?** Fix loop: list, get, run by hand, Inspector `--cli`, then debug log. Inspector works but Claude Code does not = config fault.
4. **Vetting a third-party server?** stdio is code with your rights, remote receives your data; read README and source, the third-party set changes fast and several servers were archived, start local scope, list tools and write rules first.
5. **Tool in Inspector but agent cannot call it; allowed tool still prompts?** Cannot call: deny removed it, name over 128 (still in `/mcp`), bad schema (ask Claude which tools were excluded). Prompting: typo (one underscore), unanchored glob, parentheses. Copy name from `/mcp`, compare, test.

## 9. Links

- Control MCP access for your organization (Essential, added): https://code.claude.com/docs/en/managed-mcp
- Hooks reference, MCP parts (Essential, added): https://code.claude.com/docs/en/hooks
- Debug your configuration (Essential, added): https://code.claude.com/docs/en/debug-your-config
- Connect Claude Code to tools via MCP (Essential): https://code.claude.com/docs/en/mcp
- Configure permissions (Essential): https://code.claude.com/docs/en/permissions
- MCP Inspector (Essential): https://modelcontextprotocol.io/docs/tools/inspector
