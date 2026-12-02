# Resources: 5.2 Using existing MCP servers (connect, configure, inspect, limit, debug)

Researched 2026-11-25. Sources opened this run: MCP page (https://code.claude.com/docs/en/mcp, read in parts, see section 8), Permissions page (https://code.claude.com/docs/en/permissions), MCP Inspector page, MCP servers repo, Claude Code changelog.

## 1. Key facts

1. Three transports: `http` (remote, recommended), `sse` (remote, deprecated, "use HTTP where available"), `stdio` (local process). Command: `claude mcp add --transport http <name> <url>`. https://code.claude.com/docs/en/mcp
2. Local stdio syntax: `claude mcp add [options] <name> -- <command> [args...]`. The `--` separates Claude's options from the server command; everything after it goes to the server unchanged. https://code.claude.com/docs/en/mcp
3. Example stdio add: `claude mcp add --env AIRTABLE_API_KEY=YOUR_KEY --transport stdio airtable -- npx -y airtable-mcp-server`. https://code.claude.com/docs/en/mcp
4. Option flags: `--transport`/`-t` (`http`, `sse`, `stdio`); `--header`/`-H`; `--env`/`-e` (multiple `KEY=value`); `--scope`/`-s` (`local` default, `project`, `user`). https://code.claude.com/docs/en/mcp
5. Gotcha: `--env` takes several pairs, so if the server name comes straight after `--env` it is read as another pair. Put another option (e.g. `--transport stdio`) between them. https://code.claude.com/docs/en/mcp
6. `claude mcp add-json <name> '<json>'` takes a JSON config. Use `"type": "http"`, `"sse"`, `"ws"` or `"stdio"`. An entry with a `url` but no `type` is treated as stdio and skipped. https://code.claude.com/docs/en/mcp
7. Management commands: `claude mcp list` (servers with health status), `claude mcp get <name>`, `claude mcp remove <name>`, `claude mcp login <name>` / `logout <name>` (OAuth), `claude mcp reset-project-choices`. https://code.claude.com/docs/en/mcp
8. Inside a session, `/mcp` shows server status, authenticates remote servers, and toggles servers on/off. `/mcp reconnect all` retries failed or unauthenticated servers (v2.1.284 or later). Selecting a tool in `/mcp` shows its full name `mcp__<server>__<tool>`. https://code.claude.com/docs/en/mcp
9. Scopes: Local (default; this project only; not shared; stored in `~/.claude.json`), Project (this project; shared via version control; `.mcp.json` in project root), User (all your projects; not shared; `~/.claude.json`). https://code.claude.com/docs/en/mcp
10. Precedence for a same-named server: local, then project, then user, then plugin servers, then claude.ai connectors. The whole winning entry is used; fields are not merged. https://code.claude.com/docs/en/mcp
11. Project-scoped `.mcp.json` servers need approval in interactive sessions; `claude -p` and Agent SDK runs load them without asking. Keep one out via `disabledMcpjsonServers` in settings. https://code.claude.com/docs/en/mcp
12. `.mcp.json` supports `${VAR}` and `${VAR:-default}` in `command`, `args`, `env`, `url`, `headers`. Unset variable with no default: server still loads with literal `${VAR}` and `claude mcp list` warns. https://code.claude.com/docs/en/mcp
13. In a remote server's `url`/`headers`, credential variables such as `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `AWS_BEARER_TOKEN_BEDROCK`, `HTTPS_PROXY`, `NPM_TOKEN` expand as empty. Debug-log search string: `never expanded toward a remote server` (log via `claude --debug-file /tmp/claude-debug.log`). https://code.claude.com/docs/en/mcp
14. MCP tools are named `mcp__<server>__<tool>`. Plugin-bundled servers use `mcp__plugin_<plugin-name>_<server-name>__<tool-name>`. https://code.claude.com/docs/en/mcp
15. Permission rules: Allow (use without asking), Ask (prompt), Deny (block). Evaluated deny, then ask, then allow; first match wins and specificity does not change order. Allow cannot carve an exception out of a deny. https://code.claude.com/docs/en/permissions
16. Rules are enforced by Claude Code, not the model; CLAUDE.md instructions do not change them. https://code.claude.com/docs/en/permissions
17. Deny all MCP tools: `"deny": ["mcp__*"]`. Allow rules accept tool-name globs only after a literal `mcp__<server>__` prefix with a glob-free server segment: `mcp__puppeteer__*` matches every tool of server `puppeteer`; `mcp__github__get_*` matches its `get_` tools. An unanchored allow glob (`"*"`, `"mcp__*"`) is skipped and approves nothing. https://code.claude.com/docs/en/permissions
18. Settings files skip any `mcp__` rule that has parentheses; the skipped rule appears in the invalid-settings dialog and in `claude doctor` output. To match a parameter on an MCP tool, use a deny rule via `--disallowedTools`. https://code.claude.com/docs/en/permissions
19. A bare tool-name or glob deny rule removes the tool from Claude's context entirely; a scoped rule (e.g. `Bash(rm *)`) leaves the tool and blocks matching calls. https://code.claude.com/docs/en/permissions
20. `/permissions` lists all rules and which `settings.json` each comes from. https://code.claude.com/docs/en/permissions
21. `claude mcp list` statuses (CORRECTED 2026-12-01: the Rejected status is NOT shown by `claude mcp list`; the page says "Claude Code shows it only in `claude mcp get <name>`". The page introduces this group as statuses that "report a configuration decision rather than a connection attempt, so Claude Code prints them without connecting to the server"): `✔ Connected`; `! Needs authentication`; `✘ Failed to connect`; `⏸ Pending approval (run `claude` to approve)`; `✘ Rejected (see disabledMcpjsonServers in settings)` (a `.mcp.json` server that a `disabledMcpjsonServers` entry rejects; shown only by `claude mcp get <name>`); `⊘ Disabled for this project (re-enable via /mcp)`; `✘ Blocked by enterprise managed policy`. `✘ Blocked by enterprise managed policy` appears in both `claude mcp list` and `claude mcp get <name>`. A server blocked by an allowlist, a denylist or another managed MCP restriction is hidden from both commands instead (page: "is hidden from both commands rather than shown with this status"). https://code.claude.com/docs/en/mcp
22. Quoted error messages: `MCP server "<name>" has a "url" but no "type"; add "type": "http" (or "sse" / "ws") to this entry`; `MCP server sentry already exists in local config`; `No such tool available` (resumed session called a tool whose server had not connected within 10 seconds); `spawn claude ENOENT` (command not found on PATH; use full path from `which claude`); "Incompatible auth server: does not support dynamic client registration" (needs pre-configured OAuth credentials). https://code.claude.com/docs/en/mcp
23. Reconnection: dropped remote server retried up to five times with exponential backoff; first connections failing with transient errors retried up to three times. https://code.claude.com/docs/en/mcp
24. Timeouts: `MCP_TIMEOUT=10000 claude` sets a 10-second startup timeout; `MCP_TOOL_TIMEOUT` caps tool calls; per-server `"timeout"` (ms) in the `.mcp.json` entry overrides it. https://code.claude.com/docs/en/mcp
25. Output limits: warning above 10,000 tokens; default max 25,000 tokens, adjustable with `MAX_MCP_OUTPUT_TOKENS`; over-limit results are saved to a file under `~/.claude/projects/` and replaced by a file-path message. Text results over 50,000 characters are also saved to a file. https://code.claude.com/docs/en/mcp
26. Two ways a tool goes missing, both on https://code.claude.com/docs/en/mcp (re-opened 2026-12-01).
    - Section "Tools with names longer than 128 characters": "If `/mcp` lists a tool that Claude can't call, check whether the tool's full name is longer than 128 characters. Run `/mcp` in your session and select the tool to see its full name, such as `mcp__<server>__<tool>`. Claude Code leaves an MCP tool out of the tools it sends to Claude when its full name is over 128 characters." So such a tool IS listed in `/mcp` but Claude cannot call it. The page links to the errors page entry "MCP tool name over 128 characters" for the message and ways to shorten the name (that errors page was not opened).
    - Section "Tools with invalid input schemas": Claude Code excludes a tool whose schema breaks either rule (top-level property names 1 to 64 characters of ASCII letters, digits, `_`, `.`, `-`; schema valid against JSON Schema draft 2020-12 meta-schema); the server's other tools are unaffected. "When Claude Code excludes a tool, it records the reason in the server's log and tells Claude which tools it excluded and why, so you can ask Claude why a tool is missing." Fixing the schema on the server brings the tool back the next time Claude Code loads the server's tools. So the exclusion is not silent.
    - The pages do not say that the Inspector lists a tool while `/mcp` does not; that symptom is not sourced.
27. Disable without removing: toggle in `/mcp`; stored per project in `disabledMcpServers` in `~/.claude.json`. https://code.claude.com/docs/en/mcp
28. MCP Inspector (`@modelcontextprotocol/inspector`) has Web, CLI (`--cli`) and TUI (`--tui`) clients. List a server's tools: `npx @modelcontextprotocol/inspector --cli node path/to/server/index.js --method tools/list`. Requires Node.js 22.23.4+, 24.22.1+, or 26.12.1+. The page's "Inspecting published servers" section shows an npx server command: `npx -y @modelcontextprotocol/inspector npx @modelcontextprotocol/server-filesystem ~/Desktop` (also `npx @modelcontextprotocol/inspector uvx mcp-server-git --repository ~/code/mcp/servers.git`), and says "Pass the command that launches the server as the Inspector's arguments" and "Always read a server's own README first, since every server requires different commands and arguments." That example is the documented basis for the npx form; the page shows it in the Web form, and the `--cli --method tools/list` form with an npx server command is a combination of two documented examples, not shown verbatim. Mode flags (`--web`, `--cli`, `--tui`) are recognized only at the front of the command line. (Re-opened 2026-12-01.) https://modelcontextprotocol.io/docs/tools/inspector
29. Reference servers: `@modelcontextprotocol/server-everything` (test server with prompts, resources, tools), `@modelcontextprotocol/server-filesystem`, `@modelcontextprotocol/server-memory` (npm); `uvx mcp-server-fetch`, `uvx mcp-server-git`, `uvx mcp-server-time` (Python). GitHub, Slack, PostgreSQL etc. moved to `servers-archived`. https://github.com/modelcontextprotocol/servers
30. Third-party MCP servers are not checked by Claude Code docs; this brief only documents configuration, so see section 7 for trust advice.

### 1b. Resources via @-mentions and MCP prompts as slash commands (added 2026-11, deepening)

31. Servers can expose resources you reference with @ mentions, like files. Type `@` to list resources from all connected servers (they appear alongside files; paths are fuzzy-searchable). Format: `@server:protocol://resource/path`. Examples from the page: `Can you analyze @github:issue://123 and suggest a fix?`, `Compare @postgres:schema://users with @docs:file://database/user-model`. https://code.claude.com/docs/en/mcp
32. Referenced resources are fetched automatically and included as attachments. With `claude -p`, a resource mention stays plain text. Claude Code also provides tools to list and read MCP resources when the server supports them. https://code.claude.com/docs/en/mcp
33. MCP Apps UI resources (a `ui://` URI or media type `text/html;profile=mcp-app`) do not show in `@` suggestions or in the resource-list tool; a server offering only UI resources shows an empty resource list. Reading one by URI still works. https://code.claude.com/docs/en/mcp
34. Resource reads can be stopped by denying the `ReadMcpResourceTool` tool. A deny rule on a server's skills (`Skill(mcp__docs__*)`) does not stop normal resource reads. https://code.claude.com/docs/en/mcp
35. MCP prompts become commands. Typing `/` lists them as `/servername:promptname (MCP)`; `/mcp__servername__promptname` also runs one. Arguments are space-separated after the command and split on whitespace (each argument is one token): `/mcp__github__pr_review 456`, `/mcp__jira__create_issue login-bug high`. In the `mcp__` form, characters in the server name outside `A-Z a-z 0-9 _ -` become `_`; the prompt name is used as the server declares it. Prompt results are injected directly into the conversation. A server named `anthropic-skills` has its prompts hidden (name reserved); its tools still work. https://code.claude.com/docs/en/mcp
36. Skills over MCP (public beta, Claude Code v2.1.331 or later): a server can provide skills named `<server>:<skill>`, e.g. `/docs:pdf report.pdf`. Servers can change skills at any time. Scanning, quoted from the page: "Anthropic scans skills from some connectors" and "Anthropic doesn't scan skills from other connectors or servers, including Directory servers added with `claude mcp add`." Some connectors' skills are scanned, and a version loads only after it passes the scan (scanned: third-party Directory connectors added on claude.ai; custom connectors while an Enterprise organization keeps **Skill and plugin security scanning** on). Rules: `Skill(mcp__docs__*)` (deny/ask/allow), `Skill(docs:pdf)` (one skill), deny `mcp__docs` blocks the server's skills and tools. https://code.claude.com/docs/en/mcp
    - Requirements (section "Where MCP skills are supported"): "You also need a Fable model, or Claude Opus 4.8, Sonnet 5, Haiku 5.5, or later, and a direct connection to Anthropic with feature flag fetching on." Not supported in: cloud sessions, `claude -p`, `claude remote-control` server mode, GitHub Actions, the Agent SDK; in the Desktop app, connectors, Desktop extensions and servers from `claude_desktop_config.json`; connections through cloud providers, a custom `ANTHROPIC_BASE_URL`, `apiKeyHelper`, and `ANTHROPIC_AUTH_TOKEN`; organizations with a setting such as HIPAA or zero data retention (for connectors, also customer-managed encryption keys). Works in a terminal (including JetBrains) and local Desktop app sessions; VS Code extension: rolling out. https://code.claude.com/docs/en/mcp
    - Availability (section "MCP skill availability"): `/login` on Pro, Max or Ultra: on. `/login` on Team or Enterprise: off until the organization turns them on (Owner enables **Skills over MCP** in Organization settings > Connectors for connectors; `disableDirectMcpSkills` set to `false` in managed settings for other servers). Long-lived token: on. API key or Console login: rolling out (off now); claude.ai connectors do not load with a token, key or Console login. https://code.claude.com/docs/en/mcp
    - Rule scope: the `allow` rule `Skill(mcp__docs__*)` goes in user or managed settings; "It works for servers you added at user or local scope and for managed servers, but not for connectors, `.mcp.json` servers, or plugin servers." `Skill(mcp__docs__*)` rules need v2.1.331 or later. Deny rules leave normal resource reads allowed; deny `ReadMcpResourceTool` to stop those. https://code.claude.com/docs/en/mcp
    - Troubleshooting: if skills are missing, check the supported setups, approval, the `claude --debug=mcp` log; a `/status` **Features** row naming a variable such as `DISABLE_TELEMETRY` means feature flag fetching is off (unset it and restart). Each server shows up to 100 skills. https://code.claude.com/docs/en/mcp

### 1c. Tool search, deferred loading and context cost (added 2026-11, deepening)

37. Tool search is on by default: MCP tool definitions are deferred until Claude needs them. Only tool names and server instructions load at session start. No fixed per-server tool cap; the practical limit is the context window. https://code.claude.com/docs/en/mcp
38. `ENABLE_TOOL_SEARCH` values: (unset) all MCP tools deferred (loaded upfront on models earlier than Opus 4 / Sonnet 4, earlier Agent Platform models, Foundry on Azure); `true` deferred with same fallbacks; `auto` threshold mode, tools load upfront while their definitions total under 10% of the context window, tool search turns on at 10% or more; `auto:N` custom percent 0-100 (e.g. `auto:5`); `false` all loaded upfront. Examples: `ENABLE_TOOL_SEARCH=auto:5 claude`, `ENABLE_TOOL_SEARCH=false claude`. Can also be set in the settings.json `env` field. https://code.claude.com/docs/en/mcp
39. `{"permissions": {"deny": ["ToolSearch"]}}` disables the ToolSearch tool; MCP tools then load upfront. `CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS` keeps tool search off and `ENABLE_TOOL_SEARCH` cannot override it. https://code.claude.com/docs/en/mcp
40. Per-server `"alwaysLoad": true` in the server entry loads its tools upfront regardless of `ENABLE_TOOL_SEARCH` (all server types); startup then waits for that server's tools, capped at the standard 5-second connect timeout. `"alwaysLoad": false` keeps all of a server's tools deferred (v2.1.287 or later). A server author can set `_meta["anthropic/alwaysLoad"]` on a tool. https://code.claude.com/docs/en/mcp
41. Length limits: server instructions and upfront tool descriptions are cut at 4,096 characters; descriptions of tools loaded via tool search at 16,384. `CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH` (v2.1.280 or later) changes both. https://code.claude.com/docs/en/mcp
42. `/context` shows what occupies the context window by category, including MCP tools; deferred tools are labelled `(deferred)` or `(loaded on-demand)`. https://code.claude.com/docs/en/debug-your-config and https://code.claude.com/docs/en/mcp
43. Behind an `ANTHROPIC_BASE_URL` gateway, the gateway must forward `defer_loading` tool fields and `tool_reference` blocks; an error naming them is the symptom (see "Extra inputs are not permitted" in the errors page, which was not opened). On v2.1.305+ Claude Code can retry without tool search after a 400 or 422. https://code.claude.com/docs/en/mcp

### 1d. Managed MCP policy (added 2026-11, deepening)

44. Three mechanisms: `managed-mcp.json` (exclusive control: only its servers, `managedMcpServers` servers and a few built-ins load), `managedMcpServers` in managed settings (v2.1.259+; remote servers given to every user, users keep their own), and `allowedMcpServers` / `deniedMcpServers` (filter what loads). By default anyone can connect any server. https://code.claude.com/docs/en/managed-mcp
45. `managed-mcp.json` paths: macOS `/Library/Application Support/ClaudeCode/managed-mcp.json`; Linux and WSL `/etc/claude-code/managed-mcp.json`; Windows `C:\Program Files\ClaudeCode\managed-mcp.json`. Same format as `.mcp.json`. It cannot be delivered through server-managed settings. An empty `{"mcpServers": {}}` disables MCP (except servers that load under exclusive control). https://code.claude.com/docs/en/managed-mcp
46. Allow/deny entry keys: `serverUrl` (URL, `*` wildcards), `serverCommand` (exact array of command + args, e.g. `["npx", "-y", "server"]`; `env` not compared), `serverName` (exact label, not a security control since users choose the name). Unset `allowedMcpServers` = all allowed; `[]` = none allowed; denylist always wins ("Nothing overrides a denylist match"). With `allowManagedMcpServersOnly: true` (managed source only) user/project allowlists are ignored; denylists still merge from every scope. https://code.claude.com/docs/en/managed-mcp
47. Once an allowlist has any `serverUrl` entry, remote servers must match a URL; once it has any `serverCommand` entry, stdio servers must match a command (a `serverName` match then does not count). Example URL patterns: `https://mcp.example.com/*` (port 443 only), `https://mcp.example.com:*/*` (any port). https://code.claude.com/docs/en/managed-mcp
    - The documented rule ("How a server is evaluated" table): Remote (HTTP or SSE) is allowed when it matches "A `serverUrl` entry. A `serverName` match counts only when the allowlist contains no `serverUrl` entries". Stdio is allowed when it matches "A `serverCommand` entry. A `serverName` match counts only when the allowlist contains no `serverCommand` entries". So when the allowlist has no entry of the server's own kind, a `serverName` match counts; otherwise the server is blocked. https://code.claude.com/docs/en/managed-mcp
    - "URL-only allowlist" example (entries `https://mcp.example.com/*` and `https://*.internal.example.com/*`): `https://mcp.example.com/api` Allowed; `https://api.internal.example.com/mcp` Allowed; `https://external.example.com/mcp` Blocked; "Stdio server with any command | Blocked: no name or command entries to match". The page therefore DOES state what happens to a stdio server under a URL-only allowlist: it is blocked. https://code.claude.com/docs/en/managed-mcp
    - Port rules for `serverUrl`: a hostname written out in full matches the default port only (443 for `https`, 80 for `http`); a hostname with a `*` in it matches every port; a pattern with no path matches any path (`https://mcp.example.com` = all paths, port 443 only). Hostname matching is case-insensitive; paths are case-sensitive. So `https://*.internal.example.com/*` allows `https://wiki.internal.example.com:8443/mcp`. https://code.claude.com/docs/en/managed-mcp
48. What users see: `Cannot add MCP server: enterprise MCP configuration is active and has exclusive control over MCP servers`; `Cannot add MCP server "<name>": server is explicitly blocked by enterprise policy`; `Cannot add MCP server "<name>": not allowed by enterprise policy`; a blocked configured server silently disappears from `/mcp` and `claude mcp list`; reconnect gives `MCP server <name> is blocked by enterprise managed policy`. With `--mcp-config` under `managed-mcp.json`: `You cannot dynamically configure MCP servers when an enterprise MCP config is present`. https://code.claude.com/docs/en/managed-mcp
49. Verify policy: `claude mcp list` should show only managed servers; check `/status` and the `MCP config diagnostics` section. Usage monitoring: set `OTEL_LOG_TOOL_DETAILS=1` to record MCP server and tool names in OpenTelemetry events. https://code.claude.com/docs/en/managed-mcp
50. claude.ai connectors can be switched off with `"disableClaudeAiConnectors": true` or `ENABLE_CLAUDEAI_MCP_SERVERS=false claude`; one connector can be blocked via `deniedMcpServers` (e.g. `{ "serverName": "claude.ai Slack" }`). Connectors load only with a claude.ai subscription login (not with `ANTHROPIC_API_KEY`, Bedrock, etc.); their tools are named `mcp__claude_ai_<server>__<tool>`. https://code.claude.com/docs/en/mcp and https://code.claude.com/docs/en/permissions

### 1e. OAuth login for remote servers, user side (added 2026-11, deepening)

51. A remote server needs authentication when it answers `401 Unauthorized` or `403 Forbidden`. Flow: `claude mcp add --transport http sentry https://mcp.sentry.dev/mcp`, then `/mcp` and follow the browser steps. Shell form: `claude mcp login <name>` (add `--no-browser` over SSH; it prints the URL, you paste the full redirect URL back; needs an interactive terminal, `ssh -t`). `claude mcp logout <name>` clears stored OAuth credentials. https://code.claude.com/docs/en/mcp
52. If you set an `Authorization` header (or a `headersHelper` returns one), that is used as the credential and Claude Code does not fall back to OAuth; a rejected manual header shows as failed connection, not "needs authentication". https://code.claude.com/docs/en/mcp
53. Tokens refresh automatically when a stored login has a refresh token. `claude mcp remove` deletes stored tokens and client registration locally but does not revoke them at the authorization server; run `claude mcp logout <name>` first. `/mcp` has "Clear authentication" and **Re-authenticate**. https://code.claude.com/docs/en/mcp
54. Servers without Dynamic Client Registration give "Incompatible auth server: does not support dynamic client registration". Fix: register an OAuth app, then `claude mcp add --transport http --client-id your-client-id --client-secret --callback-port 8080 my-server https://mcp.example.com/mcp` (`--client-secret` prompts with masked input; `MCP_CLIENT_SECRET` env var skips the prompt; secret is stored in the keychain/credentials file and can only be set at add time). Redirect URI form: `http://localhost:PORT/callback`. `--callback-port` alone fixes the port; `add-json` takes `"oauth":{"clientId":...,"callbackPort":8080}`. `claude mcp get <name>` shows whether credentials are configured. CIMD servers are discovered automatically. https://code.claude.com/docs/en/mcp
55. `oauth.authServerMetadataUrl` (must be `https://`) overrides discovery; default is RFC 9728 `/.well-known/oauth-protected-resource` then RFC 8414 `/.well-known/oauth-authorization-server`. `oauth.scopes` (one space-separated string) pins requested scopes; a 403 `insufficient_scope` gives a `needs additional permissions` message and the server shows as needing authentication; add the scope to `oauth.scopes` and re-authenticate. https://code.claude.com/docs/en/mcp
56. `headersHelper`: a command (script or inline) that prints a JSON object of string headers; runs at each connection with a 10-second limit; output overrides static `headers`; on a 401/403 it re-runs and retries once. Env vars set for it: `CLAUDE_CODE_MCP_SERVER_NAME`, `CLAUDE_CODE_MCP_SERVER_URL`. For project `.mcp.json` and local-scope servers it runs only after you accept the folder trust dialog; credential-looking env vars (names containing TOKEN, SECRET, PASSWORD, KEY, AUTH) are removed for project and plugin servers. https://code.claude.com/docs/en/mcp
57. Some Anthropic-hosted connectors (Microsoft 365, Gmail, Google Calendar) do not support local OAuth; error text contains `is Anthropic-hosted and doesn't support local OAuth`; connect them at claude.ai/customize/connectors instead. https://code.claude.com/docs/en/mcp

### 1f. Other hosts' config shapes and `claude mcp serve` (added 2026-11, deepening)

58. Config written for Claude Desktop, Cursor or other clients usually has an `mcpServers` block; convert with `claude mcp add-json example '{"command":"npx","args":["-y","@example/mcp-server"]}'`. A `url` entry needs `"type": "http"`, `"sse"` or `"ws"` or it is read as stdio. VS Code's `mcp.json` uses a top-level `servers` key; Claude Code needs `mcpServers` in `.mcp.json` at the repo root (not inside `.claude/`), and `settings.json` does not read an `mcpServers` key. https://code.claude.com/docs/en/mcp and https://code.claude.com/docs/en/debug-your-config
59. `claude mcp add-from-claude-desktop` imports interactively (macOS and WSL only); names may contain only letters, numbers, hyphens, underscores; duplicates get a numeric suffix (`server_1`). `cat server.json | claude mcp add-json <name> -` pipes JSON (v2.1.327+). https://code.claude.com/docs/en/mcp
60. `claude mcp serve` runs Claude Code itself as a stdio MCP server; it prints nothing on start (silent blocked terminal = running). Claude Desktop config: `{"mcpServers":{"claude-code":{"type":"stdio","command":"claude","args":["mcp","serve"],"env":{}}}}`. Use the full path from `which claude` if needed or you get `spawn claude ENOENT`. It exposes only Claude Code's tools, so the client must do its own per-call confirmation. https://code.claude.com/docs/en/mcp

### 1g. Vetting third-party servers (added 2026-11, deepening)

61. Claude Code docs: "Verify you trust each server before connecting it. Servers that fetch external content can expose you to prompt injection risk." Anthropic encourages writing your own servers or using providers you trust; it reviews connectors for the Anthropic Directory against listing criteria but "does not security-audit or manage any MCP server". Reviewing `.mcp.json` does not show every server a session can load (other scopes, claude.ai connectors and plugins add servers). https://code.claude.com/docs/en/mcp and https://code.claude.com/docs/en/security
62. The official MCP Registry is in preview ("Breaking changes or data resets may occur"). It hosts `server.json` metadata (name like `io.github.user/server-name`, package location such as npm name or remote URL, run instructions), uses namespace authentication (reverse-DNS names tied to a verified GitHub account or domain; verification via GitHub, DNS or HTTP challenge), and delegates security scanning to npm/PyPI/Docker Hub and downstream aggregators. It does not host private servers and is not meant to be consumed directly by host apps. Claude Code has no built-in registry to browse. https://modelcontextprotocol.io/registry/about and https://code.claude.com/docs/en/managed-mcp
63. Practical controls documented: stdio allowlisting needs the exact command and arguments (`serverCommand`), so a version-pinned command such as `["npx","-y","pkg@1.2.3"]` would only match that exact string. (The docs show exact-argument matching; the idea of pinning `@version` is in section 7, not a documented recommendation.) https://code.claude.com/docs/en/managed-mcp

### 1h. PreToolUse and other hook matchers on `mcp__` tools (added 2026-11, deepening)

64. MCP tools appear as regular tools in `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, `PermissionDenied`, named `mcp__<server>__<tool>`; the matcher is tested against `tool_name`. https://code.claude.com/docs/en/hooks
65. Matcher evaluation: only letters, digits, `_`, `-`, spaces, `,`, `|` means exact string(s) (list with `|` or `,`); any other character makes it an unanchored JavaScript regex. So `mcp__memory` or `mcp__brave-search` alone is exact and matches no tool; `mcp__memory__.*` matches all of that server's tools; `mcp__.*__write.*` matches any tool starting `write` from any server. Matching is case-sensitive. https://code.claude.com/docs/en/hooks and https://code.claude.com/docs/en/debug-your-config
66. Plugin servers use `mcp__plugin_<plugin-name>_<server-name>__<tool>`, so a matcher on the bare server key never fires; use `mcp__plugin_my-plugin_db__.*`. https://code.claude.com/docs/en/hooks
67. A hook can deny with `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"..."}}`; exit 0 with no output continues through normal permission flow. A hook returning `"allow"` does not override deny or ask rules, and an MCP tool marked `anthropic/requiresUserInteraction` still prompts. A hook that exits 2 blocks before permission rules are evaluated. https://code.claude.com/docs/en/hooks and https://code.claude.com/docs/en/permissions
68. Hooks can also call an MCP tool directly with handler `type: "mcp_tool"` (fields `server`, `tool`, `input` with `${tool_input.file_path}` substitution); `isError: true` is a non-blocking error unless `onFailure: "block"`. https://code.claude.com/docs/en/hooks

### 1i. Limiting a server's tools: deeper detail (added 2026-11, deepening)

69. Bare server rule IS documented: `mcp__puppeteer` matches any tool of the `puppeteer` server; `mcp__puppeteer__*` is equivalent wildcard form; `mcp__puppeteer__puppeteer_navigate` matches one tool. Allow rules for MCP tools must have no specifier; an allow rule with parentheses matches no call. https://code.claude.com/docs/en/permissions
70. Server-name edge cases for rules: characters like `.` or space become `_` (server `my.server` -> `mcp__my_server__*`); plugin servers `mcp__plugin_my-plugin_database-tools__*`; a name containing `__` or ending `_` must use the wildcard form (`mcp__reports__v2__*`); a deny/ask `mcp__reports` would also cover server `reports__v2`. https://code.claude.com/docs/en/permissions
71. Parameter matching: `Tool(param:value)` works in deny and ask rules for built-in tools (top-level scalar parameter, exact match unless `*`, omitted parameter never matches, one parameter per rule). For an MCP tool the page says only: pass a deny rule with `--disallowedTools`; a settings-file `mcp__` rule with parentheses is skipped, listed in the invalid-settings dialog and `claude doctor`. The page gives no worked MCP example; see section 8. `--disallowedTools` takes space-separated rules, e.g. `"Bash(git log *)" "Bash(git diff *)" "Edit"` (CLI reference), and a bare `"mcp__*"` removes every MCP tool. https://code.claude.com/docs/en/permissions and https://code.claude.com/docs/en/cli-reference
72. To see the parameter names Claude sends: `claude -p "<prompt>" --output-format stream-json --verbose` and read `input` in the `tool_use` block. https://code.claude.com/docs/en/permissions
73. Server authors can set tool `_meta["anthropic/requiresUserInteraction"]: true` (prompt on every call, even in `acceptEdits`/`auto`/`bypassPermissions`; denied in `dontAsk` and `-p` runs; `--permission-prompt-tool` allow converted to deny with `MCP tool requires user interaction; not supported via --permission-prompt-tool`). `annotations.readOnlyHint` and `idempotentHint` let Claude Code repeat a pending call once after a connection drop (HTTP servers); readOnly calls run in parallel. https://code.claude.com/docs/en/mcp
74. Debugging a server that will not load: `/mcp` shows status; relative paths in `command`/`args` resolve against the launch directory (use absolute paths; `npx`/`uvx` on PATH are fine); zero tools while connected: select **Reconnect**, then `claude --debug=mcp` and read stderr in `~/.claude/debug/<session-id>.txt`. `--debug='mcp,startup'` filters categories (the filter only binds with `=`). `claude --safe-mode` starts with MCP servers and other customizations disabled. https://code.claude.com/docs/en/debug-your-config and https://code.claude.com/docs/en/cli-reference

### 1j. Fixes from review round 3 (added 2026-12-01, all pages re-opened)

75. Editing `settings.json` takes effect in a running session: "the change takes effect in the running session after a brief file-stability delay, even if you create the file or the project's `.claude/` folder itself after the session started. You don't need to restart. Before v2.1.257, Claude Code didn't detect edits in a `.claude/` folder created after the session started." If `/hooks` still shows the old definition after a few seconds, run `/hooks` again. (Page context is hooks; it speaks of `settings.json` generally.) https://code.claude.com/docs/en/debug-your-config
76. Symptom rows from "Check common causes": "MCP servers in `.mcp.json` never load" | cause: "File is under `.claude/`, or its servers sit under a top-level `servers` key, as in VS Code's `mcp.json`, instead of `mcpServers`" | fix: "Project MCP config goes at the repository root as `.mcp.json`, not inside `.claude/`, with servers under the `mcpServers` key." And "MCP servers added under `mcpServers` in `settings.json` never appear" | cause: "`settings.json` does not read an `mcpServers` key" | fix: define project servers in `.mcp.json` at the repository root, or run `claude mcp add --scope user` for user-scoped servers. https://code.claude.com/docs/en/debug-your-config
77. Where hooks go: "Hooks are defined in a standalone file instead of `settings.json`" is a listed cause of "Hook never fires": "There is no standalone hooks file for project or user config. Define hooks under the `"hooks"` key in `settings.json`. Only plugins load a separate `hooks/hooks.json`." Also "Matching is case-sensitive. Tool names are capitalized: `Bash`, `Edit`, `Write`, `Read`." (That row is about a lowercase built-in tool name; it does not mention MCP names.) https://code.claude.com/docs/en/debug-your-config
78. The `if` field on a hook handler (first 100,000 of 301,913 characters of the hooks page read): Common fields table: "Permission rule syntax to filter when this hook runs, such as `"Bash(git *)"` or `"Edit(*.ts)"`. ... Only evaluated on `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, `PermissionDenied`, and `PreSkillShellCommand`. On other events, a hook with `if` set doesn't run." Matcher patterns section: "`if` uses permission rule syntax to match against the tool name and arguments together". MCP section: "Use the same scoped tool name in a handler's `if` field." The page shows NO `if` example with an MCP tool or MCP parameter; every `if` value shown is a built-in tool (`Bash(...)`, `Edit(...)`, `PowerShell(...)`, `Monitor(...)`). The MCP argument syntax inside `if` is therefore unverified (and the permissions page says settings-file `mcp__` rules with parentheses are skipped; whether that applies to a hook `if` is not stated). https://code.claude.com/docs/en/hooks and https://code.claude.com/docs/en/permissions

## 2. Setup facts

- Claude Code installed and logged in (learner has done this in 3.1). Latest version on changelog: 2.1.332 (2026-11-25). https://code.claude.com/docs/en/changelog
- Node.js needed for `npx`-based servers and the Inspector (see fact 28 for versions). https://modelcontextprotocol.io/docs/tools/inspector
- `uvx` needed for Python reference servers (`mcp-server-fetch`, `mcp-server-time`). https://github.com/modelcontextprotocol/servers
- No account or cost for the reference servers listed (Everything, Filesystem, Memory, Time); the Claude Code session itself uses normal model usage. Remote servers such as Notion need an account and OAuth. https://code.claude.com/docs/en/mcp
- Required env vars: none for reference servers. Servers needing keys take them via `--env KEY=value` or `${VAR}` in `.mcp.json`. https://code.claude.com/docs/en/mcp
- Settings file for permission rules: `permissions.allow` / `permissions.ask` / `permissions.deny` in `.claude/settings.json` (shared), `.claude/settings.local.json` (local). https://code.claude.com/docs/en/permissions

### 2b. Setup facts for the added topics (added 2026-11, deepening)

- Tool search needs a model Opus 4 / Sonnet 4 / Haiku 4.5 or later; env var `ENABLE_TOOL_SEARCH` (`auto:N`, `false`). https://code.claude.com/docs/en/mcp
- Remote OAuth practice needs an account with a real remote server (e.g. Sentry at `https://mcp.sentry.dev/mcp`); `claude mcp login` needs an interactive terminal. No account needed to practise `@`-mentions or prompts if a local server exposes resources/prompts (the Everything reference server is described as a test server with prompts, resources, tools). https://code.claude.com/docs/en/mcp and https://github.com/modelcontextprotocol/servers
- Managed policy files live in system paths needing administrator rights (see fact 45); practise policy syntax by reading only, or in a throwaway VM. Not testable without admin rights. https://code.claude.com/docs/en/managed-mcp
- Debug log: `claude --debug=mcp`, written to `~/.claude/debug/<session-id>.txt`, or `claude --debug-file <path>`. https://code.claude.com/docs/en/debug-your-config

## 3. Reference code

Sample A (stdio add with env, and the `--` separator). Source: https://code.claude.com/docs/en/mcp
```bash
claude mcp add --env AIRTABLE_API_KEY=YOUR_KEY --transport stdio airtable \
  -- npx -y airtable-mcp-server
```
Unchanged.

Sample B (project-scope `.mcp.json` with env expansion). Source: https://code.claude.com/docs/en/mcp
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
Unchanged.

Sample C (deny every MCP tool). Source: https://code.claude.com/docs/en/permissions
```json
{
  "permissions": {
    "deny": [
      "mcp__*"
    ]
  }
}
```
Unchanged. (The allow-glob forms `mcp__puppeteer__*` and `mcp__github__get_*` are quoted from the same page's prose, not code.)

### 3b. Added reference code (added 2026-11, deepening)

Sample D (OAuth with pre-registered client, fixed callback port). Source: https://code.claude.com/docs/en/mcp
```bash
claude mcp add --transport http \
  --client-id your-client-id --client-secret --callback-port 8080 \
  my-server https://mcp.example.com/mcp
```
Unchanged.

Sample E (tool search threshold, and exempting one server). Sources: https://code.claude.com/docs/en/mcp
```bash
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
Unchanged (two separate snippets from the same page, shown together).

Sample F (hook matchers on MCP tools). Source: https://code.claude.com/docs/en/hooks
```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "mcp__memory__.*",
        "hooks": [
          { "type": "command", "command": "echo 'Memory operation initiated' >> ~/mcp-operations.log" }
        ]
      },
      {
        "matcher": "mcp__.*__write.*",
        "hooks": [
          { "type": "command", "command": "/home/user/scripts/validate-mcp-write.py" }
        ]
      }
    ]
  }
}
```
Changed: reformatted the two small `hooks` objects onto single lines; content identical.

Sample G (allowlist plus denylist for managed settings). Source: https://code.claude.com/docs/en/managed-mcp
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
Changed: combined the page's "restrict to managed settings only" block with one `deniedMcpServers` entry taken from its example configuration, to show both lists together.

## 4. Versions

- Claude Code latest listed: 2.1.332, 2026-11-25. https://code.claude.com/docs/en/changelog (checked 2026-11-25)
- `/mcp reconnect all` needs 2.1.284+. https://code.claude.com/docs/en/mcp
- MCP Inspector package `@modelcontextprotocol/inspector`; docs list protocol era "2026-07-28". Package version number not shown. https://modelcontextprotocol.io/docs/tools/inspector
- Re-checked 2026-11-27: changelog top entry still 2.1.332 (2026-11-25). https://code.claude.com/docs/en/changelog
- Version gates seen on the MCP/managed pages (2026-11-27): `managedMcpServers` v2.1.259+; `alwaysLoad: false` and per-server defer v2.1.287+; `CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH` v2.1.280+; `claude mcp login`/headers via gateway sign-in v2.1.299+; piped `add-json -` v2.1.327+; Skills over MCP v2.1.331+. https://code.claude.com/docs/en/mcp and https://code.claude.com/docs/en/managed-mcp
- Default MCP startup timeout for `-p` with `--mcp-config`: 30 seconds by `MCP_TIMEOUT`. https://code.claude.com/docs/en/cli-reference

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Connect Claude Code to tools via MCP | https://code.claude.com/docs/en/mcp | add, scopes, `.mcp.json`, env expansion, statuses, errors, limits | 5.1, 3.1 | 40 min | Essential |
| Configure permissions | https://code.claude.com/docs/en/permissions | rule order, `mcp__` rule syntax, `/permissions` | 3.4 | 25 min | Essential |
| MCP Inspector | https://modelcontextprotocol.io/docs/tools/inspector | inspect a server outside Claude Code (`--cli --method tools/list`) | Node.js | 20 min | Essential |
| Reference servers repo | https://github.com/modelcontextprotocol/servers | safe servers to practise with | none | 10 min | Optional |
| MCP debugging guide | https://modelcontextprotocol.io/docs/tools/debugging.md | broader debugging (linked from Inspector page; not opened) | Inspector | unknown | Optional |

The last row was only seen as a link; not opened.

Added 2026-11 (deepening), all opened this run:

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Control MCP server access for your organization | https://code.claude.com/docs/en/managed-mcp | managed-mcp.json, managedMcpServers, allow/deny lists, user-facing messages | 5.2 core | 25 min | Essential |
| Hooks reference (Matcher patterns, Matching MCP tools) | https://code.claude.com/docs/en/hooks | `mcp__` matchers, deny output, `mcp_tool` handler | 4.4 | 20 min (only MCP parts) | Essential |
| Debug your configuration | https://code.claude.com/docs/en/debug-your-config | `/context`, `/mcp`, `--debug=mcp`, `--safe-mode`, common MCP causes | 3.4 | 15 min | Essential |
| Security (MCP security) | https://code.claude.com/docs/en/security | trust, prompt injection, what Anthropic does not audit | none | 10 min | Optional |
| The MCP Registry (about) | https://modelcontextprotocol.io/registry/about | namespace verification, preview status, what it does not scan | none | 10 min | Optional |
| CLI reference | https://code.claude.com/docs/en/cli-reference | `--disallowedTools`, `--mcp-config`, `--strict-mcp-config`, `--debug`, `claude mcp login/logout` | none | 15 min | Optional |

## 6. Maturity

Established for configuring servers with `claude mcp add`, scopes and permission rules (documented, stable CLI surface). Emerging for the Inspector's newest modes (TUI, `mcpdo` marked experimental on its page) and for `sse`, which is deprecated. The MCP ecosystem of third-party servers changes quickly (the repo says several servers were archived).

Added 2026-11: Skills over MCP is in public beta (the page says so) and the MCP Registry is in preview (its page says so), so treat both as Emerging. Tool search, OAuth login, `@` resources, MCP prompts, hook matchers and managed allow/deny lists are documented, versioned features: Established.

## 7. Team advice, not from the docs

Added 2026-11 (deepening), my own judgement:
- Pinning: for npm-based stdio servers, a pinned version (`pkg@1.2.3`) in the add command plus a matching `serverCommand` allowlist entry is a sensible vetting practice; the docs show exact-array matching but do not recommend pinning.
- Vetting checklist to teach: who publishes it (Registry namespace is a hint, not a security audit), read source and tool descriptions, what credentials it needs, whether it fetches external content (injection risk), start at `--scope local`, read-only tools first.
- Tool descriptions are text the model reads, so a changed server can change behaviour after you approved it; re-check on upgrades (the docs say servers can change skills at any time).
- Prefer layered limits: `permissions.deny` for tools plus a PreToolUse hook for argument checks, since the docs give no worked MCP parameter rule.
- Plan context cost: run `/context` before and after adding a server to see the cost; with tool search on, cost is mostly names and instructions.
- Teach hook matchers with a deliberate trap: `mcp__memory` (no `.*`) matches nothing in a hook, but as a permission rule it matches the whole server.

Earlier advice:

- Practise with the Everything or Filesystem server first; do not point a learner at servers holding real credentials.
- Treat any server as code running with the learner's rights (stdio) or as a party receiving their prompts and data (remote). Read its README and source before adding; prefer `--scope local` while testing.
- Teach the fix loop in order: `claude mcp list` status, then `claude mcp get <name>`, then run the same command by hand in a terminal, then Inspector `--cli --method tools/list`, then a `--debug-file` log.
- A planted-fault exercise works well: a wrong `npx` package name, a missing `--` separator, an unset `${VAR}`, a typo in `mcp__server__tool` in a deny rule.
- Prove limits by asking Claude to call a denied tool and showing it is refused; a `mcp__server__*` allow plus a specific deny shows deny-wins.
- Pin tool allowlists to read-only tools first; widen later.

## 8. Could not verify

- (Superseded 2026-11-27: these sections were later read through and are used as facts 31 to 57. Original note: the MCP page was first read in parts and the tool search, OAuth, @ resources, prompts and managed allowlist sections were only seen in fragments.)
- (Resolved 2026-11-27) A bare `mcp__<server>` permission rule matching a whole server: confirmed on the permissions page (fact 69). The MCP page was then read through its end (tool search, resources, prompts, OAuth, managed pointer, `claude mcp serve` all confirmed above).
- `--mcp-debug` flag: still not found; the documented forms are `--debug='mcp'` and `--debug-file` (fact 74).
- Added 2026-11-27 could-not-verify: (a) a worked `--disallowedTools` example for an MCP tool parameter, and the exact syntax such a rule takes, is not shown on the permissions or CLI pages I read; (b) version-pinning guidance for MCP servers in official docs: none found; (c) the errors page entries (e.g. `Extra inputs are not permitted`, `connection closed before the tool call was answered`) were linked but not opened; (d) the hooks page was read only to about 100,000 of 301,722 characters, so the full PreToolUse output schema and `permissionDecision` value list (`ask`, `defer`) were not confirmed; (e) the MCP page's text on "Authenticate from the command line" anchor and the first 100,000 characters were read earlier; the `claude mcp list` output format was still not seen; (f) the Security page has only a short MCP section; no tool-poisoning or rug-pull guidance exists there, so those are not covered here.
- Added 2026-12-01: the errors page entry "MCP tool name over 128 characters" (linked from the MCP page) was not opened. The hooks page was again read only to 100,000 of 301,913 characters; the `if` field facts (fact 78) come from that part. Whether an MCP parameter can be matched in a hook `if` field: not stated anywhere I read. Case-sensitivity of MCP tool names in matchers: debug-your-config states case-sensitivity only for the built-in-name row; applying it to `mcp__` names is an inference.
- Exact output of `claude mcp list` for a given server and what `/mcp` tool-list screens look like: not seen.
- MCP Inspector package version, and the MCP debugging guide page: not opened.
- Changelog page was cut off after the first 100,000 characters; the newest entry (2.1.332) is at the top.
