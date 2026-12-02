# Resources: 3.4 Settings, permission modes and permission rules

Researched 2026-11-25. Sources opened this run: permissions, settings, permission-modes (first ~100,000 of 121,905 characters), quickstart, errors (first 100,000 of 650,785 characters), npm registry. Notes for the content team in TOPICS.md contain nothing naming 3.4.

## 1. Key facts

1. Claude Code reads settings from four file scopes. User: `~/.claude/settings.json` (you, every project). Shared project: `.claude/settings.json` (commit it). Project local: `.claude/settings.local.json` (you, this project only). Managed: `managed-settings.json` and other managed sources (organization policy). https://code.claude.com/docs/en/settings
2. Installing Claude Code creates no settings file. Claude Code writes `.claude/settings.local.json` when you pick "Yes, and don't ask again" on a prompt, and `~/.claude/settings.json` when you save a user setting such as the theme. https://code.claude.com/docs/en/settings
3. Settings precedence, highest first: managed settings, command line (`--settings <file-or-json>`), project local, shared project, user. https://code.claude.com/docs/en/settings
4. List keys such as `permissions.allow` merge across files instead of overriding. https://code.claude.com/docs/en/settings
5. Settings files are strict JSON: a `//` comment or trailing comma is a syntax error, reported as a "Settings Error" at next start. A malformed single rule gives a "Settings Warning" and only that entry is skipped. https://code.claude.com/docs/en/settings
6. Run `/status` to see which settings files loaded (the `Setting sources` line). Run `claude doctor` to list entries Claude Code rejected. `/config` opens the same dialog on a different tab. https://code.claude.com/docs/en/settings
7. Claude Code watches settings files and applies most edits, including `permissions`, to the running session without a restart. https://code.claude.com/docs/en/settings
8. Permission rule format is `Tool` or `Tool(specifier)`. Example specifiers: `Bash(npm run build)` (exact command), `Read(./.env)`, `WebFetch(domain:example.com)`. A bare tool name (`Bash`, `WebFetch`, `Read`) matches all uses. https://code.claude.com/docs/en/permissions
9. Three rule lists: `allow` (use the tool without approval), `ask` (prompt), `deny` (prevent use). Evaluation order is deny, then ask, then allow; the first match decides and specificity does not change the order. A narrow allow cannot carve an exception out of a broad deny (`Bash(aws *)` deny beats `Bash(aws s3 ls)` allow). https://code.claude.com/docs/en/permissions
10. Deny wins across scopes: a user-level deny blocks a project-level allow, and a managed deny cannot be overridden by `--allowedTools`. https://code.claude.com/docs/en/permissions
11. A bare tool-name deny (for example `Bash`) removes the tool from Claude's context entirely. A scoped deny such as `Bash(rm *)` leaves the tool available and blocks matching calls when attempted. https://code.claude.com/docs/en/permissions
12. Permission rules are enforced by Claude Code, not the model. Instructions in the prompt or `CLAUDE.md` shape what Claude tries but do not change the rules. https://code.claude.com/docs/en/permissions
13. Six permission modes. https://code.claude.com/docs/en/permissions and https://code.claude.com/docs/en/permission-modes
    - `default` (labeled Manual; `manual` is an alias): prompts before most edits, shell commands and network requests.
    - `acceptEdits`: auto-accepts file edits and common filesystem commands (`mkdir`, `touch`, `mv`, `cp`) in the working directory or `additionalDirectories`.
    - `plan`: reads and read-only shell commands to explore; does not edit source files until you approve a plan.
    - `auto`: runs without routine prompts; a background classifier checks actions against your request.
    - `dontAsk`: auto-denies every call that would otherwise prompt. Permission-modes page, re-opened 2026-11-27, exact sentences: "If you set `dontAsk` mode, Claude Code auto-denies every tool call that would otherwise prompt you, though a mod you installed can still approve some of those calls." and "Claude still runs actions that need no approval in Manual mode, such as file reads inside your working directories and read-only Bash commands. Most calls that your `permissions.allow` rules or a PreToolUse hook approve run too." The same section says an allow rule or `PreToolUse` hook cannot approve recognized `rm` / `rmdir` critical-path removals (such as `rm -rf /`, `rm -rf ~`) or reads from a network path. So "most", not "all": see facts 62 to 64. (Only characters 0 to 100,000 of that page were read in this re-open.)
    - `bypassPermissions`: skips prompts except for the "actions no mode auto-approves". Use only in containers or VMs.
14. Switching modes: `Shift+Tab` cycles `default` → `acceptEdits` → `plan`; optional modes slot in after `plan`. The page says `auto` "appears when auto mode is available", and `bypassPermissions` "appears after you start with `--permission-mode bypassPermissions`, `--dangerously-skip-permissions`, `--allow-dangerously-skip-permissions`, or `permissions.defaultMode: "bypassPermissions"` in user, `--settings`, or managed settings" (the `--allow-` variant adds the mode to the cycle without activating it). The page also says: "`dontAsk`: never appears in the cycle; set it with `--permission-mode dontAsk`". Re-opened 2026-11-26: the page also contains the sentence "Enabled optional modes slot in after `plan`, with `bypassPermissions` first and `auto` last." The learner's cycle may differ, so write down what appears. Startup flag: `claude --permission-mode plan` (also `dontAsk`, `manual`). Settings key: `permissions.defaultMode`. Precedence: flag, then `defaultMode`, then built-in default. https://code.claude.com/docs/en/permission-modes
15. `permissions.defaultMode` values `auto` and `bypassPermissions` do not take effect from project or local settings; set them in user or managed settings or use `--permission-mode`. https://code.claude.com/docs/en/settings and https://code.claude.com/docs/en/permission-modes
16. To prevent bypass or auto mode, set `permissions.disableBypassPermissionsMode` or `permissions.disableAutoMode` to `"disable"`. These work from any scope but are most useful in managed settings. https://code.claude.com/docs/en/permissions
17. Bash wildcard: `*` matches any text including spaces. `Bash(ls *)` matches `ls` and `ls -la` but not `lsof`; `Bash(ls*)` matches `lsof` too. Put `*` after the subcommand: `Bash(git log *)` allows only `git log`; `Bash(git *)` allows every git command. `Bash(ls:*)` is an equivalent trailing-wildcard form. https://code.claude.com/docs/en/permissions
18. Compound commands: recognized separators are `&&`, `||`, `;`, `|`, `|&`, `&` and newlines. Every subcommand must be allowed for an allow rule to run without a prompt. A deny or ask rule applies if any subcommand matches. https://code.claude.com/docs/en/permissions
19. A Bash deny rule is not a security boundary. `Bash(curl *)` stops `curl https://example.com` but not `/usr/bin/curl ...` or `sh -c 'curl ...'`. `Bash(git push *)` does not stop `git -C . push origin main`. For OS-level enforcement use sandboxing; to inspect full command text use a PreToolUse hook. https://code.claude.com/docs/en/permissions
20. Read/Edit path rules use gitignore syntax with four anchors: `//path` absolute from filesystem root; `~/path` from home; `/path` relative to the settings source (project root in project settings, but `~/.claude/` in user settings); `path` or `./path` relative to cwd. A single leading `/` is not an absolute path. https://code.claude.com/docs/en/permissions
21. File rules only work on `Read(...)` and `Edit(...)`. `Write(path)`, `Glob(path)`, `Grep(path)` rules with a path never match; use `Edit(...)` in place of `Write` and `Read(...)` in place of `Grep`/`Glob`. A `Read` deny rule also blocks Edit/Write on the same path. `.claudeignore` has no effect. https://code.claude.com/docs/en/permissions
22. Read/Edit deny rules apply to built-in file tools, to redirect targets and to recognized file commands (`cat`, `head`, `tail`, `sed`, `tee`). They do not apply to a Python or Node script that opens files itself, or `grep -r pattern .`. Use the sandbox for that. https://code.claude.com/docs/en/permissions
23. Working directory is where you launched Claude. Extend with `--add-dir <path>`, `/add-dir`, or `permissions.additionalDirectories`. `permissions.blockReadsOutsideWorkingDirectories` and `permissions.blockWritesOutsideWorkingDirectories` set to `true` make file tools refuse outside paths in every mode including `bypassPermissions`. The writes key (v2.1.314+) does not limit shell commands. https://code.claude.com/docs/en/permissions
24. Project `.claude/settings.json` `permissions.allow` rules and `additionalDirectories` apply only after the user accepts the workspace trust dialog. `deny` and `ask` rules apply immediately. `claude -p` shows no dialog, does not use those allow rules, and prints a `this workspace has not been trusted` warning to stderr. Exception: `.claude/settings.local.json` allow rules apply without the trust step while that file stays untracked by git (if git tracks it, trust applies too). Settings page, section "Keep personal settings out of a repository": https://code.claude.com/docs/en/settings and https://code.claude.com/docs/en/permissions
25. PreToolUse hooks do not bypass rules: a matching deny rule blocks and a matching ask rule still prompts even if a hook returns `"allow"`. A hook that exits with code 2 blocks the call even when an allow rule matches. https://code.claude.com/docs/en/permissions
26. Protected paths (`.git`, `.claude`, `.vscode`, `.idea`, `.husky` and others; files such as `.gitconfig`, `.bashrc`, `.mcp.json`): writes prompt in `default`/`acceptEdits`, are denied in `dontAsk`, allowed in `bypassPermissions`. `permissions.allow` rules do not pre-approve protected-path writes. https://code.claude.com/docs/en/permission-modes
27. Messages useful for proving a block: `File is covered by a Read deny rule in your permission settings`; `<path>: Writes outside the working directories are blocked (permissions.blockWritesOutsideWorkingDirectories)`; startup warnings `matches no tool · check for typos`, `... has a wildcard before the rest of the command`, `Invalid permission rule "..." was skipped: Malformed Tool(content) rule`. https://code.claude.com/docs/en/errors (table of messages only; sections not fully read). NOTE: what triggers the `... has a wildcard before the rest of the command` warning was NOT read. Do not claim it fires for `Bash(ls*)` or `Bash(git *)`. The only related wording found is on the permission-modes page, which lists "Shell rules that start with a wildcard, like `Bash(* --version)`" among rules dropped on entering auto mode; that is a different mechanism and not shown to be the same message.
28. Read-only Bash commands (`ls`, `cat`, `echo`, `pwd`, `head`, `tail`, `grep`, `find`, `wc`, `which`, `diff`, `stat`, `du`, `cd`, read-only `git`) run without a prompt in every mode; the set is not configurable. Add an `ask` or `deny` rule to change one. https://code.claude.com/docs/en/permissions
29. MCP rules: `mcp__<server>__*` or `mcp__<server>__<tool>`. Deny rules with `mcp__*` block all MCP tools. Allow rules with parentheses on `mcp__` tools match nothing. https://code.claude.com/docs/en/permissions
30. `/permissions` opens a dialog to view and manage tool permissions: "The dialog lists all permission rules and the `settings.json` file each rule comes from." Adding or removing a rule applies from Claude's next tool call in the same turn (before v2.1.234 the command queued until the turn finished). https://code.claude.com/docs/en/permissions

### 1b. Sandboxing: OS-level enforcement for Bash (added 2026-11, deepening)

Source for this subsection: https://code.claude.com/docs/en/sandboxing (first 100,000 of 111,990 characters read; last ~12,000 not read) and https://code.claude.com/docs/en/permissions (section "How permissions interact with sandboxing").

31. `/sandbox` opens a panel. Page wording (re-opened 2026-11-27): "This opens the sandbox panel with three tabs, plus a Dependencies tab on Linux when the optional seccomp filter is missing". Tabs: Mode ("choose how sandboxed commands are approved"), Overrides ("choose whether commands that fail under the sandbox can fall back to running unsandboxed"; this is `allowUnsandboxedCommands`), Config ("view the resolved sandbox settings"). The page also says: "When a dependency is missing, the Dependencies tab in `/sandbox` lists which of `ripgrep`, `bubblewrap`, `socat`, and the seccomp filter your platform lacks." and "If the panel shows only a Dependencies tab, the sandbox can't start yet." So the tab appears beside the others for a missing optional item such as seccomp, and is the only tab when the sandbox cannot start. Separate startup behaviour: "By default, when the platform doesn't support the sandbox or the dependency check at startup fails, Claude Code runs commands without sandboxing. To make Claude Code exit at startup instead, set `sandbox.failIfUnavailable` to `true`." The dependency check runs at startup, so restart Claude Code after installing packages. The sandbox is off by default; enable it with `/sandbox` or `sandbox.enabled: true` in `~/.claude/settings.json`. https://code.claude.com/docs/en/sandboxing
32. The sandbox applies to Bash, PowerShell and Monitor commands and the processes they start. It does not apply to file tools (Read/Edit/Write), MCP servers or hooks. Also outside it: WebFetch, WebSearch, local MCP servers, status line commands, `apiKeyHelper`, `excludedCommands` matches and unsandboxed retries. Added 2026-11-27, sandboxing page section "What runs outside the sandbox": "tools such as Read, Edit, Write, WebFetch, and WebSearch follow permission rules instead. A `denyRead` entry doesn't stop the Read tool, and `allowedDomains` doesn't limit WebFetch"; "command hooks, local MCP servers, plugin monitors, LSP servers, and helper commands such as your status line command and `apiKeyHelper` run with your full access"; and "a mod runs its own code inside Claude Code, so its file access, network requests, and programs started with `$.process` aren't sandboxed". https://code.claude.com/docs/en/sandboxing
33. Mechanisms: macOS uses the built-in Seatbelt framework (no install). Linux and WSL2 use `bubblewrap` plus `socat`. WSL1 is not supported. Native Windows runs commands unsandboxed. Built on the open source `@anthropic-ai/sandbox-runtime`. Linux install: `sudo apt-get install bubblewrap socat` (Ubuntu/Debian) or `sudo dnf install bubblewrap socat` (Fedora); restart Claude Code afterwards.
34. Two sandbox modes with the same restrictions. Auto-allow: sandboxed commands run without a prompt (content-scoped ask rules such as `Bash(git push *)`, `excludedCommands` and unsandboxed retries still prompt or block). Regular permissions: every Bash command still goes through the normal permission flow.
35. Default boundaries: writes only to the working directory, the per-user temp directory and `--add-dir` / `permissions.additionalDirectories` (protected paths stay write-denied); reads cover most of the machine including `~/.ssh` and `~/.aws/credentials`; network has no direct route and goes through a local proxy whose allowed domains start empty; environment variables (including secrets) are inherited. CORRECTION 2026-11-27 (sandboxing page, re-opened): the Network row ends "Your permission mode decides what happens to other hosts." A host outside the allowed domains does NOT simply fail. Section "Hosts outside your allowed domains" table: `bypassPermissions` mode, and plan mode with bypass permissions available: "Allowed without a prompt". Manual mode, `acceptEdits` mode, and plan mode otherwise: "You get a prompt". Auto mode: "Refused unless the command listed the host and the classifier approved the list". `dontAsk` mode: "Refused". Also: "With `strictAllowlist` or `allowManagedDomainsOnly` on, the built-in sandbox proxy refuses the connection in every permission mode. In `bypassPermissions` mode, hosts outside your allowed domains are allowed unless one of them is on." and "A connection to a host in `deniedDomains` is refused in every permission mode too." SCOPE of `strictAllowlist` (sandboxing page, "Network isolation", re-opened 2026-11-27): "Set `strictAllowlist` to `true` in user, managed, or CLI `--settings` settings, Claude Code denies sandboxed commands access to any host outside the allowlist instead of prompting." and "Setting it in a repository's `.claude/settings.json` or `.claude/settings.local.json` has no effect." The page's table "Locks that apply without an admin-required sandbox" (re-opened 2026-12-02) has the row: setting `network.strictAllowlist`; where you set it "Managed settings, `--settings`, user settings"; third column, headed "What Claude Code ignores in a repository's settings": "The proxy ports, `allowedDomains`, and `WebFetch(domain:...)` allow rules". The Strict allowlist bullet adds: "The allowlist is `allowedDomains` plus domains from `WebFetch(domain:...)` allow rules, or only the managed settings entries when `allowManagedDomainsOnly` is set." and "[Locks that apply without an admin-required sandbox] covers a repository's entries." Consequence stated by the page: once `strictAllowlist` is on in managed, `--settings` or user settings, a repository's `allowedDomains` list (for example pypi.org) and its `WebFetch(domain:...)` allow rules are ignored, so the allowlist must be supplied from the user, managed or `--settings` source itself. Requires Claude Code v2.1.219 or later. `allowManagedDomainsOnly` (page, "Managed lockdown"): "if `allowManagedDomainsOnly` is set in managed settings, non-allowed domains are blocked automatically instead of prompting, and only `allowedDomains` and `WebFetch(domain:...)` allow rules from managed settings are honored." So a project `.claude/settings.json` alone cannot make an unlisted host refuse in `default` mode; it still prompts. (Only characters 0 to 100,000 of the page were read in this re-open.) Permissions page (WebFetch section) agrees: a sandboxed `curl` to a host outside the allowlist "Claude Code still prompts you for that host". https://code.claude.com/docs/en/sandboxing
36. Sandbox keys named on the page: `sandbox.enabled`; `sandbox.failIfUnavailable` (exit at startup instead of running unsandboxed); `sandbox.allowUnsandboxedCommands` (when `false` the `dangerouslyDisableSandbox` retry is ignored); `sandbox.excludedCommands`; `sandbox.filesystem.allowWrite` / `denyWrite` / `denyRead` / `allowRead` / `disabled`; `sandbox.network.allowedDomains` / `deniedDomains` / `strictAllowlist` (works only from user, managed or `--settings`; no effect in a repository's project or local settings, see fact 35) / `allowManagedDomainsOnly` (managed settings) / `allowLocalBinding` / `allowAllUnixSockets` / `allowUnixSockets` / `httpProxyPort` / `socksProxyPort` / `tlsTerminate`; `sandbox.credentials.files` and `sandbox.credentials.envVars` (each entry has `"mode": "deny"` or `"mask"`). `sandbox.autoAllowBashIfSandboxed` is named on the permissions page.
37. Permissions and sandbox are complementary. Permission rules decide whether a tool runs (checked before execution). The sandbox restricts the running process whatever the model chose. Sandbox paths/domains merge with `Edit`, `Read` and `WebFetch(domain:...)` rules. Path syntax differs: sandbox `/tmp/build` is absolute and `~/.kube` is home-relative, while permission rules use `//path` for absolute.
38. Sandbox limits stated on the page: tools that ignore proxy variables (plain `ssh`, most database drivers) cannot reach hosts even when allowed; UDP, HTTP/3 over QUIC and ICMP cannot leave; the proxy checks hostnames and does not inspect TLS unless experimental `network.tlsTerminate` is on (needed for `mask` credentials); `docker` is incompatible; `filesystem.disabled: true` or `allowNestedUserNamespaces: true` weaken the boundary.
39. By default a sandboxed command can be retried outside the sandbox, and an allow rule or `bypassPermissions` can approve that retry with no prompt (permission-modes page, "Critical paths" controls list: "Strict sandbox mode: by default a sandboxed command can be retried outside the sandbox, and an allow rule or `bypassPermissions` mode can approve that retry with no prompt. Strict sandbox mode turns the retry off"). CONFIRMED 2026-11-27, sandboxing page, section "Turn off the retry with strict sandbox mode": "You can disable the unsandboxed retry by setting `"allowUnsandboxedCommands": false` in your sandbox settings. With the retry disabled, Claude Code ignores the `dangerouslyDisableSandbox` parameter. While the sandbox is running, commands Claude runs are then sandboxed unless they match an `excludedCommands` entry. To keep Claude Code from running commands unsandboxed when the sandbox can't start, also set `failIfUnavailable`. The `/sandbox` **Overrides** tab shows this setting as **Strict sandbox mode**." Further statements from that section: "A `false` in your user settings, `--settings`, or managed settings holds even when a project's settings set `true`" (before v2.1.285 a project's `true` overrode a user `false`); disabling the retry in managed settings or with `--settings` makes the sandbox admin-required, and Claude Code then ignores repository settings that loosen the sandbox, `excludedCommands` entries included; strict mode covers commands Claude runs, while commands you type at the `!` shell-mode prompt run outside the sandbox unless the session is a background session or a Linux session with `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB` set. The page also shows an organization example `{"sandbox": {"enabled": true, "failIfUnavailable": true, "allowUnsandboxedCommands": false}}` (seen earlier in the run). https://code.claude.com/docs/en/sandboxing and https://code.claude.com/docs/en/permission-modes
40. A `WebFetch(domain:*)` allow rule also lets sandboxed commands reach any host, while bare `WebFetch` in `allow` does not change the sandbox allowlist. Source: https://code.claude.com/docs/en/permissions (section "Allow or deny every fetch").

### 1c. The rest of settings.json (added 2026-11, deepening)

Sources: https://code.claude.com/docs/en/settings-reference (462,469 characters; fetched in five 100,000-character windows, but each window was summarized for the keys asked; the last window, 400,000 to 462,469, was only skimmed at its first 40 lines; see section 8) and https://code.claude.com/docs/en/settings.

41. `env`: "Set environment variables for every session and for the subprocesses Claude Code starts from it." Object of name to string. Example: `{"env": {"DISABLE_AUTO_COMPACT": "1", "ANTHROPIC_BASE_URL": "https://proxy.example.com"}}`. In project and local settings, variables a checked-out repo should not control are dropped (file-location, sign-in, OTEL exporter, `CLAUDE_CODE_EVEN_MORE_DANGEROUSLY_SKIP_PERMISSIONS`, etc.), with a warning visible via `claude --debug`. Env vars are not a level in the precedence stack; per pair, `ANTHROPIC_MODEL` applies over the `model` key.
42. `model`: "Set the model every new session uses." String alias or full ID, example `{"model": "claude-sonnet-5"}`. `--model` beats `ANTHROPIC_MODEL`, and both beat the key. A managed `model` is a starting default, not a lock; the locks are `availableModels` and `deniedModels`.
43. `apiKeyHelper`: a shell command (run via `/bin/sh` on macOS/Linux, `cmd` on Windows); its output is sent as both `X-Api-Key` and `Authorization: Bearer` headers. Example `{"apiKeyHelper": "/bin/generate_temp_api_key.sh"}`. Runs outside the sandbox.
44. `hooks`: object keyed by hook event; each value is an array of `{ "matcher", "hooks" }` groups. Hooks merge across files and managed hooks cannot be removed from other files. Example from the page: `PreToolUse` with matcher `Bash` and `{ "type": "command", "command": "~/.claude/hooks/check-bash.sh" }`.
45. `statusLine`: object with `type: "command"`, a `command` string, optional `padding`, `refreshInterval` (minimum 1), `hideVimModeIndicator`.
46. `attribution`: object with `commit` and `pr` strings and a `sessionUrl` Boolean, or `false` to hide all attribution (`false` needs v2.1.281+). `includeCoAuthoredBy` is deprecated since v2.0.62 (replaced by `attribution`); default `true`; `false` omits the commit trailer and PR text.
47. `outputStyle`: string, name of a built-in (Explanatory, Learning) or custom output style; any file; `{"outputStyle": "Explanatory"}`.
48. `cleanupPeriodDays`: the settings index describes it only as "Choose how many days Claude Code keeps transcripts before deleting them" (any file). The full entry was not reached (see section 8). The settings page shows a managed-file example `"cleanupPeriodDays": 7` as a single value replaced by the later file.
49. MCP approval keys: `enableAllProjectMcpServers` (Boolean; approve every server in project `.mcp.json` without a prompt; in an untrusted folder honored only from user, managed and `--settings`, ignored in the shared project file; a `disabledMcpjsonServers` entry still rejects). `enabledMcpjsonServers` approves specific servers; `disabledMcpjsonServers` rejects specific servers; `allowedMcpServers` is an allowlist of servers users can add; `deniedMcpServers` blocks by URL, command or name (index descriptions only for the last four).
50. `disableAllHooks`: Boolean; turns off hooks, any custom status line and any custom file-suggestion command; only managed settings can disable managed hooks. `allowManagedHooksOnly`: Managed scope Boolean; `true` means only managed hooks run, plus Agent SDK hooks and hooks from force-enabled plugins.
51. Settings can also change per session without a file: `--settings` (inline JSON or a regular file up to 2 MiB; applied above user/project/local, below managed; cannot set Managed or Global config keys), a per-key flag (`--model`, `--effort`), or the key's paired environment variable. `CLAUDE_CONFIG_DIR` moves the home-directory settings, history and plugins. `--setting-sources user,project,local` (comma-separated) chooses which file sources load. Sources: settings page and https://code.claude.com/docs/en/cli-reference.
52. `skipDangerousModePermissionPrompt` (scope user, local or managed): Claude Code sets it to `true` in `~/.claude/settings.json` when you accept the first bypass-mode warning dialog. https://code.claude.com/docs/en/permission-modes and settings-reference index.

### 1d. Managed settings: delivery and lock keys (added 2026-11, deepening)

Source: https://code.claude.com/docs/en/managed-settings (read first ~260 lines of the saved output; remainder not read) unless stated.

53. Managed file paths: macOS `/Library/Application Support/ClaudeCode/managed-settings.json`; Linux and WSL `/etc/claude-code/managed-settings.json`; Windows `C:\Program Files\ClaudeCode\managed-settings.json`. The legacy Windows path `C:\ProgramData\ClaudeCode\managed-settings.json` is not read. Check with `/status`: the `Setting sources` line shows `Enterprise managed settings (file)`.
54. Four delivery mechanisms: server-managed (claude.ai admin console or self-hosted Claude apps gateway; fetched at startup, polled hourly); MDM or OS policy (macOS configuration profile in the `com.anthropic.claudecode` managed-preferences domain, or Windows `HKLM\SOFTWARE\Policies\ClaudeCode` value named `Settings` as `REG_SZ`/`REG_EXPAND_SZ`; read at startup, rechecked every 30 minutes); file-based (reloaded when a file changes); HKCU registry on Windows/WSL (user-writable, used only when no admin document is present above it).
55. Drop-in directory: `managed-settings.d/` next to `managed-settings.json`. Claude Code merges `managed-settings.json` first, then every `*.json` in the directory alphabetically (use prefixes like `10-telemetry.json`, `20-security.json`). Single values: later wins; lists: combined, duplicates removed; nested blocks (`env`, `sandbox`): merged key by key.
56. Combining managed sources: `managedSourcesBehavior` defaults to `"first-wins"` (use the highest-ranked source that delivers a policy key, ignore the rest; no warning). `"merge"` (v2.1.242+) applies every admin source. Rank: remote settings, then MDM/OS policy, then managed files, then HKCU. `/status` names the source used and those skipped.
57. `allowManagedPermissionRulesOnly` (Managed, Boolean): when `true`, Claude Code ignores `allow`, `ask`, `deny` rules in user, project, local and `--settings` files, ignores `--allowedTools`, hides the always-allow choices in prompts and stops saving new rules. `--disallowedTools` rules and the session's own deny and ask rules still apply (they only restrict). Verbatim example from the managed-settings page: `{"permissions": {"deny": ["Read(./.env)", "Read(./secrets/**)"], "disableBypassPermissionsMode": "disable"}, "allowManagedPermissionRulesOnly": true}`.
58. `permissions.denyInsteadOfPrompting` (v2.1.319+): "Claude Code denies a tool call that would otherwise wait on a prompt, and the turn continues." Scope: user or managed, and `--settings`; a repository cannot set it. A call still goes ahead if an allow rule, your permission mode or auto mode's classifier approves it. It works with the current mode; `dontAsk` is a separate mode. Example on the page: `{"permissions": {"defaultMode": "auto", "denyInsteadOfPrompting": true}}`. https://code.claude.com/docs/en/settings-reference and permissions page.
59. `permissions.disableBypassPermissionsMode: "disable"`: Claude Code rejects `--dangerously-skip-permissions` and ignores an agent definition's `permissionMode: bypassPermissions`. Works from any scope. https://code.claude.com/docs/en/settings-reference
60. Security-sensitive keys where a stricter lower-level value still wins over managed: `permissions.blockReadsOutsideWorkingDirectories: true` (v2.1.257+) and `permissions.blockWritesOutsideWorkingDirectories: true` (v2.1.314+) from any scope; `permissions.denyInsteadOfPrompting: true` from `~/.claude/settings.json` or `--settings` (v2.1.319+); `autoMode.classifyAllShell: true` from user or `--settings`. https://code.claude.com/docs/en/settings (table "Exceptions to managed settings precedence")
61. Managed policy reaches Agent SDK sessions even when `settingSources` excludes user/project/local. Cloud sessions in Anthropic-hosted environments get only server-managed settings. https://code.claude.com/docs/en/managed-settings

61a. `allowedMcpServers` merge and lock (managed-settings page, re-opened 2026-11-27; whole page read). A developer "can add entries to lists such as `permissions.allow` and `allowedMcpServers`, so deploy the list's `allowManaged*Only` key where it has one." The lock for MCP is `allowManagedMcpServersOnly`: "a `true` in any admin source turns the MCP allowlist lock on. While the lock is on, the managed `allowedMcpServers` list comes from the highest-ranked admin source that sets one. A server-managed list replaces a lower source's list rather than combining with it." "Without the lock, Claude Code reads `allowedMcpServers` from the managed source it applies, so under `"first-wins"` an unselected admin source's list is ignored. Requires Claude Code v2.1.273 or later." Under `managedSourcesBehavior: "merge"`, `allowedMcpServers` is a "restriction allowlist": taken whole from the highest-ranked source that sets it, not combined. `deniedMcpServers` is a list: an entry in any admin source applies (v2.1.273+); under merge the lists combine. If `allowedMcpServers` is present but invalid in managed settings, it is enforced as an empty allowlist (no user-added servers admitted; `managedMcpServers` and `managed-mcp.json` servers still load); an individual invalid entry is stripped (fail-closed fallbacks need v2.1.282+). https://code.claude.com/docs/en/managed-settings

### 1e. Actions no mode auto-approves, and critical-path removals (added 2026-11, deepening)

Source: https://code.claude.com/docs/en/permission-modes (whole page now read: 0 to 100,000 and 95,000 to end).

62. Not auto-approved in any mode, `bypassPermissions` included: tools matched by an explicit `ask` rule; connector tools your organization set to `ask`; tools that need user interaction (`AskUserQuestion`, MCP tools marked `requiresUserInteraction`); recognized `rm` / `rmdir` critical-path removals and Bash commands flagged `Dangerous rm operation not ruled out`; the cross-session messaging safeguards; reads outside working directories while `permissions.blockReadsOutsideWorkingDirectories` is on (v2.1.257+); writes outside them while `blockWritesOutsideWorkingDirectories` is on (v2.1.314+). PowerShell commands flagged `could not fully check your permission rules` are also not auto-approved.
63. Critical paths for `rm`/`rmdir`: filesystem root; direct children of root (`/usr`, `/etc`); home directory; Windows drive roots; the working directory and its parents; and, in the page's wording (re-opened 2026-11-27): "Your additional working directories and their parents, but only when the removal is a glob under one of them, such as `rm -rf <dir>/*`. `rm -rf <dir>` on the directory itself doesn't trigger this check." Also flagged: a glob under a shell variable such as `rm -rf "$DIR"/*` (rewrite as `"${DIR:?}"/*`), and targets that are only command-substitution output. No allow rule, `Bash(*)`, sandbox auto-allow or `PreToolUse` `"allow"` can approve them.
64. Outcome per mode for a critical-path removal: `default` and `acceptEdits` ask; `plan` asks; `auto` asks in the terminal with a two-minute countdown, elsewhere denies; `dontAsk` denies; `bypassPermissions` asks in the terminal with a countdown. After three unanswered countdowns Claude Code denies further ones immediately (v2.1.281+). Denial text: `Dangerous rm operation not ruled out — the shell may read this command differently than it was parsed`; in `auto` or `bypassPermissions`: `This command could not be checked for dangerous rm operations: the shell may read it differently than it was parsed.` Mounted drives: `Dangerous rm operation on mounted drive path: <path>`.
65. Env switches (launch environment only, ignored in a settings `env` block): `CLAUDE_CODE_EVEN_MORE_DANGEROUSLY_SKIP_PERMISSIONS=1` (v2.1.311+) lets critical removals run with no prompt in `bypassPermissions`; `CLAUDE_CODE_DISABLE_DANGEROUS_RM_TIMEOUT=1`; `CLAUDE_CODE_DISABLE_MOUNTED_DRIVE_RM_PROMPT=1`; `CLAUDE_CODE_DISABLE_SUBSTITUTION_RM_PROMPT=1`; `CLAUDE_CODE_DISABLE_INLINE_SHELL_RM_PROMPT=1`.
66. Entering `bypassPermissions`: you cannot enter it from a session started without it enabled. Start with `claude --permission-mode bypassPermissions` (equivalent `--dangerously-skip-permissions`) or `permissions.defaultMode: "bypassPermissions"`. On Linux/macOS it refuses to start as root or `sudo` with `--dangerously-skip-permissions cannot be used with root/sudo privileges for security reasons`. While it is available in an interactive terminal, plan mode's blocks cannot be relied on.
67. Protected-path writes by mode: `default`, `acceptEdits` prompted; `plan` can be allowed with bypass available, otherwise classifier or prompt; `auto` routed to the classifier; `dontAsk` denied; `bypassPermissions` allowed. (Updates fact 26.)

### 1f. Auto mode in depth (added 2026-11, deepening)

Sources: https://code.claude.com/docs/en/permission-modes (section "Eliminate permission prompts with auto mode") and https://code.claude.com/docs/en/auto-mode-config.

68. What it is: a separate classifier model reviews actions before they run and blocks ones that go beyond your request, target unrecognized infrastructure, or follow hostile content Claude read. The page warns it "reduces permission prompts but does not guarantee safety."
69. Requirements: all plans; on Team and Enterprise available by default and an admin can disable with `permissions.disableAutoMode: "disable"` in managed settings (removes it from the `Shift+Tab` cycle). Models: on the Anthropic API, Claude Platform on AWS and Claude Models on Google Cloud: Opus 4.6+, Sonnet 4.6+, Haiku 5.5 or a Fable model; on Bedrock, Google Cloud's Agent Platform, Microsoft Foundry and gateway sessions: Sonnet 5+, Opus 4.7+, Haiku 5.5, Fable. Not supported on any provider: Sonnet 4.5, Opus 4.5, Haiku 4.5, claude-3 models. From v2.1.283 auto is the built-in starting mode for interactive terminal and VS Code sessions on every plan and provider (so the learner's default may already be `auto`; check `/status`).
70. Classifier inputs: your user messages, tool calls other than read-only lookups, and your CLAUDE.md content. Tool results are stripped, so hostile file or web content cannot manipulate the classifier directly. It trusts the working directory and the remotes configured when the session started; a remote added later with `git remote add` / `git remote set-url` is not trusted. Boundaries stated in conversation are a block signal but are not stored as rules and can be lost to context compaction, so use a deny or ask rule.
71. Blocked by default (examples): `curl | bash`; sending sensitive data to external endpoints; production deploys and migrations; mass cloud-storage deletion; granting IAM or repo permissions; force push; `git reset --hard`, `git clean -fd` etc.; `terraform destroy` and similar; merging an unapproved PR; printing live credentials. Allowed by default (examples): local file operations in the working directory; installing dependencies from lock files or manifests; read-only HTTP; pushing to the repository you are working in (not deploy-named branches such as `production`, `gh-pages`). Print the built-in lists with `claude auto-mode defaults` (`--label <prefix>` for one rule, v2.1.208+).
72. Fallback: 3 blocks in a row or 20 total pauses auto mode and prompting resumes (thresholds not configurable; in `-p` runs without `--permission-prompt-tool` the action just does not run and Claude keeps working). Blocked actions appear in the **Recently blocked** tab of `/permissions` (press `r` to approve a retry; that adds no rule).
73. On entering auto mode, broad allow rules that grant arbitrary code execution are dropped: `Bash(*)`, `PowerShell(*)`, wildcarded interpreters like `Bash(python*)`, wrapper-plus-wildcard like `Bash(timeout *)`, rules starting with a wildcard like `Bash(* --version)`, some wildcarded paths like `Bash($HOME/bin/*)` or `PowerShell(C:\tools\x.exe *)` (permission-modes page, re-opened 2026-11-27), package-manager run commands, `Agent` and `Monitor` allow rules. Narrow rules such as `Bash(npm test)` stay. Dropped rules return when you leave auto mode.
74. Order relative to rules: `permissions.ask` and `permissions.deny` are evaluated before the classifier; ask rules cannot be auto-approved by it; deny blocks before it is consulted. Source: auto-mode-config page, table "Pick the mechanism that matches how firm the boundary needs to be".
75. `autoMode` settings block (read only from `~/.claude/settings.json`, managed settings and `--settings`/SDK; NOT from `.claude/settings.json` or `.claude/settings.local.json`): `environment` (trusted infrastructure, prose entries), `allow`, `soft_deny`, `hard_deny` (all arrays of prose rules). Include the literal string `"$defaults"` in each list to keep built-ins. Precedence inside the classifier: `hard_deny` blocks unconditionally; `soft_deny` next (user intent and `allow` exceptions can override); `allow` overrides matching `soft_deny`; explicit specific user intent clears remaining soft blocks. `autoMode.classifyAllShell: true` suspends your Bash/PowerShell allow rules while auto mode is active.
76. Commands: `claude auto-mode defaults`, `claude auto-mode config` (effective lists), `claude auto-mode critique` (AI feedback on custom rules), `claude auto-mode reset` (removes `autoMode` from user settings; `--yes` skips prompt; v2.1.212+), `/auto-mode-setup` (drafts `environment` entries; v2.1.228+ on Pro/Max/Team). Default trusted scope: only the working directory and the repo's configured remotes.

### 1g. Rule forms for other tools (added 2026-11, deepening)

Source: https://code.claude.com/docs/en/permissions

77. `Agent(AgentName)` controls subagents: `Agent(Explore)`, `Agent(Plan)`, `Agent(my-custom-agent)`. Disable one: `{"permissions": {"deny": ["Agent(Explore)"]}}` (or `--disallowedTools`).
78. Parameter rules: deny and ask rules can match a top-level input parameter on any built-in tool with `Tool(param:value)`, for example `Agent(model:opus)`, `Agent(isolation:worktree)`, `Bash(run_in_background:true)`. One parameter per rule; `*` wildcard in value; allow rules do not use this form; primary content fields cannot be matched this way. CORRECTED 2026-11-27 against the permissions page, which lists five: "`command` for Bash and PowerShell, `file_path` for Read, Edit, and Write, `path` for Grep and Glob, `notebook_path` for NotebookEdit, and `url` for WebFetch. A rule like `Bash(command:rm *)` would be bypassable by a compound command, so Claude Code ignores it and emits a startup warning. Use `Bash(rm *)`, `Read(./path)`, or `WebFetch(domain:host)` instead." `Skill(skill:<name>)` deny matches the skill under any of its names. Find parameter names with `claude -p "..." --output-format stream-json --verbose` and read the `tool_use` block's `input`.
79. `WebFetch(domain:example.com)` matches that host only; `WebFetch(domain:*.example.com)` matches subdomains at any depth but not the apex; `WebFetch(domain:*)` matches every domain; a mid-position `*` matches only text between dots (`example.*` matches `example.org`, not `example.evil.com`). Wildcards need v2.1.172+. Bare `WebFetch` in `deny` removes the tool; `WebFetch(domain:*)` in `deny` keeps the tool but refuses each fetch and blocks sandboxed hosts too.
80. `WebSearch`: the permissions page documents no specifier form for it, only the tool-type table row (approval required: Yes; "don't ask again" saved permanently per repository). The general bare-name rule says a bare tool-name deny removes the tool; applying that to `WebSearch` is the generic rule, not a WebSearch-specific statement.
81. MCP: `mcp__puppeteer` and `mcp__puppeteer__*` match all tools of the server; `mcp__puppeteer__puppeteer_navigate` one tool. Server names with `.` or spaces become `_` (`my.server` becomes `mcp__my_server__*`). Plugin servers: `mcp__plugin_<plugin>_<server>__*`. Allow rules with parentheses on `mcp__` tools are skipped as invalid; to block some calls of an MCP tool use `--disallowedTools` with `Tool(param:value)`.
82. Other tool-name rules: `PowerShell(Get-ChildItem *)` (aliases canonicalized, case-insensitive); `Cd(<path-pattern>)` rules limit what `/cd` can move to (a bare `Cd` deny disables `/cd`; any `Cd` allow rule switches to allowlist mode). Deny/ask tool-name globs: `"*"` and `"mcp__*"`; allow globs only after a literal `mcp__<server>__` prefix.

### 1h. CLI flags vs settings rules (added 2026-11, deepening)

Source: https://code.claude.com/docs/en/cli-reference and https://code.claude.com/docs/en/agent-sdk/permissions

83. `--allowedTools` / `--allowed-tools`: "Tools that execute without prompting for permission" (same pattern syntax as permission rules, example `"Bash(git log *)" "Bash(git diff *)" "Read"`). It adds allow rules; it does not restrict which tools exist.
84. `--disallowedTools` / `--disallowed-tools`: deny rules. A bare name removes the tool from Claude's context (`"Edit"`, `"*"` removes every tool, `"mcp__*"` every MCP tool); a scoped rule such as `Bash(rm *)` leaves the tool and denies matching calls.
85. `--tools`: restricts which built-in tools exist: `""` disables all, `"default"` the default set, or names like `"Bash,Edit,Read"`. It does not affect MCP tools; deny those with `--disallowedTools "mcp__*"`.
86. `--permission-mode` accepts `default`, `acceptEdits`, `plan`, `auto`, `dontAsk`, `bypassPermissions`, or `manual` (alias for `default`, v2.1.200+); overrides `defaultMode`. `--allow-dangerously-skip-permissions` adds `bypassPermissions` to the Shift+Tab cycle without starting in it. `--permission-prompt-tool mcp__<server>__<tool>` answers prompts in `-p` mode; `--permission-prompts none` (v2.1.259+) makes unattended prompts deny.
87. In `claude -p` and Agent SDK runs with no mode set (v2.1.302+), the session starts in Manual (`default`); calls needing approval are denied unless approved by an allow rule, hook, `canUseTool` callback or `--permission-prompt-tool`. Example: `claude -p "Run the test suite and fix any failures" --permission-mode auto`. https://code.claude.com/docs/en/permission-modes
88. A managed deny cannot be overridden by `--allowedTools` (https://code.claude.com/docs/en/permissions, fact 10); with `allowManagedPermissionRulesOnly`, `--allowedTools` is ignored (https://code.claude.com/docs/en/managed-settings).

### 1i. Agent SDK and settings sources (added 2026-11, deepening)

Source: https://code.claude.com/docs/en/agent-sdk/permissions

89. SDK evaluation order: 1 hooks, 2 deny rules, 3 ask rules, 4 permission mode, 5 allow rules, 6 `canUseTool` callback. A deny rule denies even in `bypassPermissions` and even when a hook returned `allow`; `dontAsk` skips step 6 and denies.
90. SDK options `allowed_tools` / `disallowed_tools` (Python) and `allowedTools` / `disallowedTools` (TypeScript) add to the allow and deny lists. `disallowed_tools=["Bash"]` removes the tool definition; `["Bash(rm *)"]` denies matching calls in every mode. `allowed_tools=["Read"]` with `bypassPermissions` still approves `Bash`, `Write`, `Edit`: use `disallowed_tools` to block.
91. Settings files are read when the `project` setting source is enabled, which it is for default `query()` options. If you set `setting_sources` (TypeScript `settingSources`) explicitly, include `"project"` for `.claude/settings.json` rules to apply. Managed settings load even if sources exclude the rest.
92. Locked-down agent pattern: `allowedTools: ["Read", "Glob", "Grep"]` with `permissionMode: "dontAsk"` (TypeScript snippet on the page). Set mode with `ClaudeAgentOptions(permission_mode="default")`; change mid-session with `await client.set_permission_mode("acceptEdits")`.

### 1j. Audit logging and programmable permission hooks (added 2026-11, deepening)

93. Audit trail via OpenTelemetry: set `CLAUDE_CODE_ENABLE_TELEMETRY=1` and exporters `OTEL_METRICS_EXPORTER` (otlp, prometheus, console, none) and `OTEL_LOGS_EXPORTER` (otlp, console, none); permission decisions are logged events, so the logs exporter must be set. Event `claude_code.tool_decision` has attributes `tool_name`, `tool_use_id`, `decision` (`"accept"` or `"reject"`), `tool_source` (`builtin`, `mcp`, `sdk_host_builtin_mcp`) and `source`; `source` is `"config"` for automatic decisions (settings rules, managed policy, flags, the mode, the auto classifier, session grant) and the page also lists `"hook"`, `"user_permanent"`, `"user_temporary"`, `"user_abort"`, `"user_reject"` (their definitions were in the unread part). Metric `claude_code.code_edit_tool.decision` counts Edit/Write/NotebookEdit accept/reject. Repositories cannot set OTEL exporter variables in project settings; managed settings can lock the destination. https://code.claude.com/docs/en/monitoring-usage (read 0 to 100,000 of 183,752).
94. `PreToolUse` hook decision JSON lives under `hookSpecificOutput`: `permissionDecision` is `"allow"` (skips the prompt, except actions no mode auto-approves and network-path reads), `"deny"` (prevents the call), `"ask"` (prompts) or `"defer"` (ends the turn so the tool can be resumed; needs `-p`); `permissionDecisionReason` (shown to Claude for deny, to the user for ask); `updatedInput` (replaces the entire input object); `additionalContext`. With several hooks the precedence is `deny` > `defer` > `ask` > `allow`. Deny and ask rules are still evaluated whatever the hook returns. Exit 0 with no output means no decision; `continue: false` alone does not block a PreToolUse call. https://code.claude.com/docs/en/hooks (read 0 to 200,000 of 301,722).
95. `PermissionRequest` hook returns `hookSpecificOutput.decision` with `behavior` (`"allow"` or `"deny"`), optional `updatedInput`, `updatedPermissions` (allow only), and for deny `message` and `interrupt`. Exit code 2 is not read as a decision on this event. It cannot approve what a deny rule refuses. `PermissionDenied` hook can return `hookSpecificOutput.retry: true`; its input includes `tool_name`, `tool_input`, `tool_use_id`, `reason`. https://code.claude.com/docs/en/hooks
96. Hook-versus-rule precedence: a hook that exits 2 blocks even when an allow rule matches (before rules are evaluated). A hook `"allow"` cannot override deny/ask rules, critical-path `rm`, network-path reads. In plan mode a hook `"allow"` has no effect on non-read-only calls. https://code.claude.com/docs/en/permissions (section "Extend permissions with hooks")

### 1l. Review fixes (added 2026-11-27)

102. Mods and the deny-first order. Permissions page, section "Precedence among rules, hooks, and mods": hook decisions don't bypass rules ("a matching deny rule blocks the call, and a matching ask rule still prompts even when the hook returned `"allow"` or `"ask"`"), and "That precedence covers hooks in settings files and in a plugin's `hooks/hooks.json`." A mod that handles the `tool.check` event "answers after the `PreToolUse` hooks have run". With managed settings, a `managed-mcp.json` file, or a Team or Enterprise `/login` as the session's credential, the built-in guard loads by default, and then a call a deny rule refuses stays refused, an ask-rule call still prompts, a call a `PreToolUse` hook blocked stays blocked. Without any of the three: "the mod can approve a call that a `PreToolUse` hook blocked, and some calls that a deny rule refuses", and a mod-approved call "can skip the prompt from an ask rule, a `PreToolUse` hook, or `permissions.blockReadsOutsideWorkingDirectories`", and can skip `--permission-prompt-tool` or `canUseTool`. In that setup: auto mode, a mod-approved call can run without a classifier check; plan mode, the mod cannot approve a call that is not read-only; `dontAsk`, the mod can approve a call that nothing but the mode would deny. "Don't rely on a permission rule to stop a tool call a mod makes itself." A session on an API key or `CLAUDE_CODE_OAUTH_TOKEN` is not using the login. https://code.claude.com/docs/en/permissions

103. Broken managed file. Managed-settings page, section "Find entries Claude Code dropped": "When a managed settings file, drop-in file, MDM plist, or HKLM registry value is present but can't be parsed as a JSON object, Claude Code refuses to start and prints an error naming the source, even when another admin source delivers a valid policy." File case: "the file isn't valid JSON, or its top level isn't an object". Not a failure: an absent source; an empty managed settings file counts as `{}`; a malformed HKCU value (notice in `/status` and `claude doctor`). If the OS denies a read (for example a root-only file), the session starts without that source's policies; any other read failure exits at startup with a message to contact an administrator. Fail closed (v2.1.282+): a top-level key with a single restrictive value, such as `allowManagedPermissionRulesOnly`, `disableAutoMode` or `skipDangerousModePermissionPrompt`, set to something unreadable "reads as that value until you fix it" (report says `was present but invalid`); an invalid `permissions.defaultMode` reads as `default`; while a `deny` or `ask` list in `permissions` cannot be read, `allow` and `additionalDirectories` are withheld. The page gives no remove-with-sudo instruction; that is team advice (section 7). https://code.claude.com/docs/en/managed-settings

### 1k. Settings via environment variables (added 2026-11, deepening)

Source: https://code.claude.com/docs/en/env-vars (opened 2026-11-27; text is 194,775 characters; 0 to 100,000 read through a summary, then 100,000 onward read as a raw table of `CLAUDE_CODE_*` variables up to about `CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL`; the tail after that was not read). The page does have a mapping and precedence section.

97. Permissions and auto mode variables (page table "Permissions and auto mode"): `CLAUDE_CODE_AUTO_MODE_SERVER` ("Set to `0` to use Claude Code's own classifier instead of asking the server to review auto mode actions"); `CLAUDE_CODE_ENABLE_AUTO_MODE` ("No effect. Auto mode is available by default."); `CLAUDE_CODE_DISABLE_DANGEROUS_RM_TIMEOUT`, `CLAUDE_CODE_EVEN_MORE_DANGEROUSLY_SKIP_PERMISSIONS`, `CLAUDE_CODE_DISABLE_INLINE_SHELL_RM_PROMPT`, `CLAUDE_CODE_DISABLE_SUBSTITUTION_RM_PROMPT`, `CLAUDE_CODE_DISABLE_MOUNTED_DRIVE_RM_PROMPT`, `CLAUDE_CODE_DISABLE_POWERSHELL_CMD_RM_DENY` (each "Set to `1`" to relax one critical-path removal check; see fact 65); `CLAUDE_CODE_DISABLE_PERMISSION_PROMPT_NOTIFY_HOOKS`; `CLAUDE_CODE_AUTO_MODE_MODEL` (model for auto mode classifier requests, v2.1.302+). Also on the page: `CLAUDE_CODE_STRICT_INLINE_SHELL_RM_PROMPT=1` (flags more inline `-c` scripts Claude Code cannot check; set in the launching environment, not an `env` block; v2.1.299+); `CLAUDE_CODE_RESTRICTED=1` (start in restricted mode, same as `--restricted`; ignored in a settings `env` block; v2.1.248+); `CLAUDE_CODE_SAFE_MODE=1` (skip CLAUDE.md, skills, plugins, hooks, MCP servers and more for troubleshooting; "Managed settings policy still applies"); `CLAUDE_CODE_SHELL_PREFIX` (wraps Bash tool calls, hook, status line and stdio MCP commands; "Useful for logging or auditing"); `CLAUDE_CODE_SCRIPT_CAPS` (JSON limiting calls per script when `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB` is set, example `{"deploy.sh": 2}`; the page calls it "a defense-in-depth control").
98. Variables paired with a settings key (page table "Settings-linked toggles": "Each of these has a matching settings key. Where noted, the environment variable takes precedence."): `CLAUDE_CODE_DISABLE_AGENT_VIEW` = `disableAgentView`; `CLAUDE_CODE_DISABLE_WORKFLOWS` = `disableWorkflows`; `CLAUDE_CODE_DISABLE_BUNDLED_SKILLS` = `disableBundledSkills`; `CLAUDE_CODE_DISABLE_FILE_CHECKPOINTING` overrides `fileCheckpointingEnabled`; `CLAUDE_CODE_DISABLE_AUTO_MEMORY` (1 disables; 0 forces on, overriding `autoMemoryEnabled: false`); `CLAUDE_CODE_DISABLE_GIT_INSTRUCTIONS` takes precedence over `includeGitInstructions`; `CLAUDE_CODE_AUTO_CONNECT_IDE` is read before `autoConnectIde`; `CLAUDE_CODE_ENABLE_PROMPT_SUGGESTION` over `promptSuggestionEnabled`; `CLAUDE_CODE_ENABLE_AWAY_SUMMARY` over `awaySummaryEnabled`; `CLAUDE_CODE_BASH_EDIT_DIFF` over `bashEditDiffEnabled`; `BASH_MAX_OUTPUT_LENGTH` is ignored if `bashOutputMaxChars` is set. Model and auth: `ANTHROPIC_MODEL` ("Overridden by `--model` and `/model`") pairs with `model`; `CLAUDE_CODE_EFFORT_LEVEL` "Overrides `--effort`, `/effort`, and the `modelSettings` and `effortLevel` settings"; `CLAUDE_CODE_API_KEY_HELPER_TTL_MS` is the refresh interval for `apiKeyHelper`. The page lists no environment variable that pairs with `permissions.allow`, `permissions.deny` or `permissions.defaultMode`: it names none. (A statement about absence, based on the part of the page read; the page tail was not read.)
99. Precedence section of the page ("Precedence: environment variables vs. settings files"): "For `ANTHROPIC_MODEL` and `CLAUDE_CODE_AUTO_CONNECT_IDE`, the variable wins, and the `model` or `autoConnectIde` setting applies only when the variable is unset." "A value in a settings file `env` block replaces the inherited shell value in most sessions. The exceptions are on the linked settings reference page." "`env` values follow settings precedence, so managed settings override user and project settings for the same variable." Timing: "Shell variables are read at startup. `env` changes in a settings file are reapplied when the file changes, but startup-only features (such as OpenTelemetry) keep their startup values. Removing a variable from the file doesn't unset it in a running session."
100. The `env` key, page section "The `env` key in settings.json": example `{"env": {"API_TIMEOUT_MS": "1200000", "CLAUDE_CONFIG_DIR": "/home/you/.claude-work"}}`. "Values are copied as written. Shell expansion doesn't happen, so `~` and `$HOME` stay literal. Use absolute paths." "You can set variables in `env` but not remove them. To neutralize a variable inherited from your shell, set it to an empty string: `"CLAUDE_CODE_USE_VERTEX": ""`."
101. Variables a project or local `env` block cannot set (page list): `CLAUDE_CONFIG_DIR`; OpenTelemetry exporter variables; `CLAUDE_CODE_ENABLE_TELEMETRY`; `BETA_TRACING_ENDPOINT`; `CLAUDE_CODE_ENABLE_CFC` (a value of `1` is ignored); `CLAUDE_AX_SCREEN_READER`, `CLAUDE_AX_PREPARK_MS`, `CLAUDE_AX_STARTUP_QUIET_MS`; `CLAUDE_CODE_DISABLE_ATTACHMENTS`; `CLAUDE_CODE_DISABLE_FILE_MENTIONS`; `CLAUDE_CODE_DISABLE_RESPONSE_COMPRESSION`; `CLAUDE_CODE_DISABLE_PROXY_SCHEME_REPAIR`. Also from the page: "Several rm-prompt and permission-bypass variables must be set in the launch environment, not the `env` block", naming `CLAUDE_CODE_EVEN_MORE_DANGEROUSLY_SKIP_PERMISSIONS`, `CLAUDE_CODE_DISABLE_DANGEROUS_RM_TIMEOUT`, `CLAUDE_CODE_DISABLE_INLINE_SHELL_RM_PROMPT`, `CLAUDE_CODE_DISABLE_SUBSTITUTION_RM_PROMPT`, `CLAUDE_CODE_DISABLE_MOUNTED_DRIVE_RM_PROMPT`, `CLAUDE_CODE_DISABLE_POWERSHELL_CMD_RM_DENY`, `CLAUDE_CODE_DISABLE_DEFERRED_TOOL_RESUME`. Individual entries elsewhere say "Ignored in project and local settings" (for example `CLAUDE_CODE_OAUTH_TOKEN`) or "ignores this variable in a settings file's `env` block" (`CLAUDE_CODE_RESTRICTED`). The page's own list of ignored variables links to https://code.claude.com/docs/en/settings-reference.md#variables-claude-code-ignores-in-env, which was not opened here.

## 2. Setup facts

- Install (macOS/Linux/WSL): `curl -fsSL https://claude.ai/install.sh | bash`. Windows PowerShell: `irm https://claude.ai/install.ps1 | iex`. Homebrew: `brew install --cask claude-code`. WinGet: `winget install Anthropic.ClaudeCode`. Check: `claude --version` (prints a number followed by `(Claude Code)`). https://code.claude.com/docs/en/quickstart
- Account needed: Claude subscription (Pro, Max, Ultra, Team, Enterprise), a Claude Console account (pre-paid API credits), or a supported cloud provider. First `claude` run prompts login; `/login` re-authenticates. If `ANTHROPIC_API_KEY` is set and you approve it, login is skipped. https://code.claude.com/docs/en/quickstart
- Start in a project: `cd /path/to/project` then `claude`. Native installs auto-update; Homebrew and WinGet do not. https://code.claude.com/docs/en/quickstart
- No extra packages are needed for this topic. Project files to create: `.claude/settings.json` and optionally `.claude/settings.local.json` (add to `.gitignore` yourself if created by hand). https://code.claude.com/docs/en/settings
- Editor autocomplete: add `"$schema": "https://json.schemastore.org/claude-code-settings.json"`; the schema can lag newest releases. https://code.claude.com/docs/en/settings
- Using Claude Code costs subscription quota or API credits. https://code.claude.com/docs/en/quickstart

### Setup facts added 2026-11 (deepening)

- Sandbox on macOS: nothing to install (Seatbelt). Linux/WSL2: `sudo apt-get install bubblewrap socat` (Ubuntu/Debian) or `sudo dnf install bubblewrap socat` (Fedora), then restart Claude Code. Optional seccomp filter for Unix-socket blocking: `npm install -g @anthropic-ai/sandbox-runtime`. Native Windows cannot sandbox. https://code.claude.com/docs/en/sandboxing
- Safe sandbox trial without editing files: `claude --settings '{"sandbox": {"enabled": true, "allowUnsandboxedCommands": false}}'` (page's own one-session example). https://code.claude.com/docs/en/sandboxing
- Auto mode needs a supported model and plan (see fact 69); inspect with `claude auto-mode defaults` and `claude auto-mode config` (v2.1.208+). https://code.claude.com/docs/en/auto-mode-config
- Audit logging lab needs an OTLP collector or the `console` exporter: `export CLAUDE_CODE_ENABLE_TELEMETRY=1`, `export OTEL_LOGS_EXPORTER=console` (values `otlp, console, none` from the page; using `console` for a local test is a choice among those listed values). https://code.claude.com/docs/en/monitoring-usage
- Managed settings lab needs write access to a system directory (`/Library/Application Support/ClaudeCode/` on macOS, `/etc/claude-code/` on Linux, `C:\Program Files\ClaudeCode\` on Windows), usually admin rights. A learner can instead pass the same JSON with `--settings`, but `--settings` is not managed and cannot demonstrate `allowManagedPermissionRulesOnly`. https://code.claude.com/docs/en/managed-settings
- Unattended-run test: `claude -p "..." --permission-mode dontAsk` or `--permission-prompts none` (v2.1.259+). https://code.claude.com/docs/en/cli-reference

## 3. Reference code

### A. Settings file with allow and deny rules
Source: https://code.claude.com/docs/en/settings
```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "permissions": {
    "allow": [
      "Bash(npm run lint)",
      "Bash(npm run test *)"
    ],
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)"
    ]
  }
}
```
Unchanged. (The docs show it in `~/.claude/settings.json`; for this topic it can be saved at `.claude/settings.json`, a location change only, not a content change.)

### B. Wildcard allow with a deny
Source: https://code.claude.com/docs/en/permissions
```json
{
  "permissions": {
    "allow": [
      "Bash(npm run *)",
      "Bash(git commit *)"
    ],
    "deny": [
      "Bash(git push *)"
    ]
  }
}
```
Unchanged.

### C. Default mode key and startup flag
Source: https://code.claude.com/docs/en/permission-modes (re-opened 2026-11-26; the JSON matches the page example, shown under `~/.claude/settings.json`, section "Start in a different permission mode")
```json
{
  "permissions": {
    "defaultMode": "default"
  }
}
```
```bash
claude --permission-mode dontAsk
```
Unchanged. (JSON matches the page example; the `claude --permission-mode dontAsk` command is the page's wording in the Shift+Tab cycle bullet.)

### D. Sandbox: block home reads, allow the project (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/sandboxing ("place in project `.claude/settings.json`")
```json
{
  "sandbox": {
    "enabled": true,
    "filesystem": {
      "denyRead": ["~/"],
      "allowRead": ["."]
    }
  }
}
```
Unchanged.

### E. Sandbox: restrict network domains only (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/sandboxing
```json
{
  "sandbox": {
    "enabled": true,
    "filesystem": {
      "disabled": true
    },
    "network": {
      "allowedDomains": ["github.com", "*.npmjs.org"]
    }
  }
}
```
Unchanged. (The page notes `filesystem.disabled: true` weakens the boundary; teach it as a trade-off example, not a recommendation.)

### F. Managed settings file (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/managed-settings (step "Write managed-settings.json")
```json
{
  "permissions": {
    "deny": [
      "Read(./.env)",
      "Read(./secrets/**)"
    ],
    "disableBypassPermissionsMode": "disable"
  },
  "allowManagedPermissionRulesOnly": true
}
```
Unchanged. Save as the OS-specific `managed-settings.json` path in fact 53.

### G. Auto mode trusted environment and extra rules (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/auto-mode-config (sections "Define trusted infrastructure" and "Override the block and allow rules"); samples joined into one.
```json
{
  "autoMode": {
    "environment": [
      "$defaults",
      "Source control: github.example.com/acme-corp and all repos under it"
    ],
    "soft_deny": [
      "$defaults",
      "Never run database migrations outside the migrations CLI, even against dev databases"
    ]
  }
}
```
Changed from the original: combined the first example's `environment` list (kept only its first two entries) with one `soft_deny` entry taken from the second example; dropped the `allow` and `hard_deny` lists. Goes in `~/.claude/settings.json`, not project settings.

### H. PreToolUse hook that denies (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/hooks (section "How a hook resolves"; output of the page's `block-rm.sh` script)
```json
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "Destructive command blocked by hook"
  }
}
```
Unchanged. (The script that prints it, and the settings entry that registers it, were not captured verbatim; the registering shape is the `hooks` example in fact 44.)

### I. Telemetry for permission decisions (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/monitoring-usage (Quick start)
```bash
export CLAUDE_CODE_ENABLE_TELEMETRY=1
export OTEL_METRICS_EXPORTER=otlp
export OTEL_LOGS_EXPORTER=otlp
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
export OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4317
claude
```
Changed from the original: removed comment lines, the optional `OTEL_EXPORTER_OTLP_HEADERS` line and the two export-interval lines.

## 4. Versions (as of 2026-11-25)

- Latest `@anthropic-ai/claude-code` on the npm registry: 2.1.332. https://registry.npmjs.org/@anthropic-ai/claude-code/latest
- Version-gated features seen in the docs: `permissions.blockWritesOutsideWorkingDirectories` v2.1.314+; `blockReadsOutsideWorkingDirectories` v2.1.257+; `auto`/`bypassPermissions` in project settings ignored (bypass before v2.1.257 took effect from any file); WebFetch wildcards v2.1.172+. https://code.claude.com/docs/en/settings and https://code.claude.com/docs/en/permissions
- Model IDs shown in the settings page examples: `claude-sonnet-5`, `claude-opus-5-5`. Not needed for this topic.
- Re-checked 2026-11-27: `@anthropic-ai/claude-code` latest is still 2.1.332. https://registry.npmjs.org/@anthropic-ai/claude-code/latest
- Version gates added 2026-11 (deepening): `permissions.denyInsteadOfPrompting` v2.1.319+; `--permission-prompts` v2.1.259+; `manual` alias v2.1.200+; `claude auto-mode defaults` v2.1.208+, `auto-mode reset` v2.1.212+; `/auto-mode-setup` v2.1.228+ (Pro/Max/Team, v2.1.233+ on native Windows; v2.1.283+ on Enterprise/Console key); `CLAUDE_CODE_EVEN_MORE_DANGEROUSLY_SKIP_PERMISSIONS` v2.1.311+; critical-path rm countdown v2.1.281+; auto as built-in starting mode v2.1.283+; `claude -p`/SDK start in `default` v2.1.302+; `managedSourcesBehavior: "merge"` v2.1.242+; `attribution: false` v2.1.281+. Sources: pages named beside each fact above.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Configure permissions | https://code.claude.com/docs/en/permissions | Rules, syntax, order, path anchors, working directories, trust, hooks | 3.2 | 60 min | Essential |
| Settings files and precedence | https://code.claude.com/docs/en/settings | Four scopes, precedence, `/status`, broken files | 3.2 | 30 min | Essential |
| Permission modes | https://code.claude.com/docs/en/permission-modes | Mode table, Shift+Tab, dontAsk, protected paths | 3.2 | 25 min | Essential |
| Quickstart | https://code.claude.com/docs/en/quickstart | Install and first session | none | 10 min | Optional (done in 3.1) |
| Errors reference | https://code.claude.com/docs/en/errors | Exact warning and denial wording | 3.2 | 15 min (search only) | Optional |
| Example settings files | https://code.claude.com/docs/en/settings-example | Team settings file | settings page | 10 min | Optional; linked from the settings page, not opened |

(The last row was not opened; see section 8.)

### Resources added 2026-11 (deepening)

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Sandboxing | https://code.claude.com/docs/en/sandboxing | `/sandbox`, modes, keys, limits | permissions page | 30 min | Essential |
| Configure auto mode | https://code.claude.com/docs/en/auto-mode-config | `autoMode` block, `claude auto-mode` commands | permission-modes page | 25 min | Essential |
| Deploy managed settings | https://code.claude.com/docs/en/managed-settings | Paths per OS, MDM, drop-ins, merge | settings page | 30 min | Essential |
| CLI reference | https://code.claude.com/docs/en/cli-reference | `--allowedTools`, `--disallowedTools`, `--tools`, `--settings` | 3.2 | 15 min (flags only) | Essential |
| Agent SDK permissions | https://code.claude.com/docs/en/agent-sdk/permissions | Six-step order, SDK options, `dontAsk` pattern | permissions page | 20 min | Optional (module 6) |
| Monitoring usage (OpenTelemetry) | https://code.claude.com/docs/en/monitoring-usage | `tool_decision` event, setup | none | 20 min | Optional |
| Hooks reference | https://code.claude.com/docs/en/hooks | PreToolUse `permissionDecision`, PermissionRequest | permissions page | 40 min | Optional (module 4) |
| Environment variables | https://code.claude.com/docs/en/env-vars | Variables paired with settings keys, `env` key, precedence, variables a project `env` cannot set | settings page | 20 min (search the permission sections) | Essential for the `env` concept; opened 2026-11-27 |

## 6. Maturity

Established for rules, scopes, deny-first order and `defaultMode` (long-documented core). Emerging for `auto` mode and its classifier, and for fast-moving keys such as the `block*OutsideWorkingDirectories` pair and `denyInsteadOfPrompting`, which carry recent version gates. Docs change often, so check `claude --version` against the version gates.

Added 2026-11 (deepening): Sandboxing is documented by Anthropic with an open-source runtime (`@anthropic-ai/sandbox-runtime`) but is off by default and has stated gaps (native Windows unsandboxed, `docker` incompatible, `tlsTerminate` experimental): Established for the macOS/Linux core, Emerging for the credential-masking and TLS features. Managed settings delivery: Established. Auto mode and the `autoMode` block: Emerging (rapid version-gated changes, model and plan requirements, classifier behaviour described by the vendor only; the page says it "does not guarantee safety"). OpenTelemetry permission events: Emerging (page marks some spans as beta).

## 7. Team advice, not from the docs

- Prove a block three ways: attempt it in an interactive session, check `/permissions` shows the rule and its file, and run `claude -p` with a prompt that tries the action. Keep the denied-attempt transcript as evidence.
- Test a block with a harmless target (a dummy `.env`, a file named `blocked-test.txt`), never a real secret or real remote.
- Test the bypass forms too (`/usr/bin/curl`, `sh -c`, `git -C . push`) so learners see why a Bash deny is not a boundary.
- Start with `permissions.defaultMode` left at `default`, allow only specific commands, and widen only when a prompt repeats.
- Commit `.claude/settings.json` with deny rules; keep personal allows in `.claude/settings.local.json`.
- Do not demonstrate `bypassPermissions` outside a throwaway container.
- Lab 3 needs "one action shown being blocked": a `Read(./.env)` deny and a `Bash(git push *)` deny are cheap to demonstrate.

Added 2026-11 (deepening), team advice, not from the docs:
- Layer the controls and name what each one is for: rules decide what Claude may try, the sandbox limits what a process can do, a PreToolUse hook adds custom logic, managed settings stop people loosening any of it, telemetry records what happened. A learner who can say which layer stops which failure has the topic.
- Prove a sandbox block with a harmless probe: with the sandbox on, ask Claude to run a command that writes to a file outside the working directory or fetches a domain not in `allowedDomains`, and keep the refusal output. Then repeat with `sh -c` or an absolute path to show the Bash deny rule alone would not have stopped it.
- Compare three blocks side by side in one lab: a `deny` rule, a sandbox restriction, a `dontAsk` run. Record which message each produces; since the exact runtime wording was not found in the docs (section 8), have the learner capture it and write it into their notes.
- Do not teach `autoMode.environment` entries as a security boundary; the page itself says additive entries can override an organization `soft_deny`. Real boundaries are `permissions.deny` and the sandbox.
- For unattended CI, prefer a narrow `allow` list plus `dontAsk` (or `denyInsteadOfPrompting`) over `bypassPermissions`; then test that a denied action fails the job rather than hangs.
- If a hand-written managed-settings.json has a JSON error, Claude Code will not start (fact 103); fix the file or remove it with sudo. The sudo instruction is our advice, not stated on the page. Validate the JSON before saving it to the system directory.
- Managed settings are hard to test on a laptop without admin rights; use a throwaway VM or container, and say so in the lab.

## 8. Could not verify

Current list (rewritten 2026-11-27; one list, each item marked open or closed; it supersedes every older note below it):

1. `/permissions`: dialog contents confirmed in text (fact 30; auto-mode-config adds Auto mode and Recently blocked tabs). OPEN: exact screen layout in a live session.
2. Exact runtime denial text for a denied Bash call: OPEN. Only `Permission to use mcp__workspace__bash has been denied.` (Cowork) is sourced; the errors page was read only for its first 100,000 of 650,785 characters.
3. Permission-modes page tail (critical-path removals): CLOSED (facts 62 to 67). Sub-sections on restricted mode, background sessions and `claude agents` were not seen. The 2026-11-27 re-open for fact 13 read only characters 0 to 100,000.
4. Settings-reference: OPENED, partly (see 1c; facts 58 and 59 cite it). Full `cleanupPeriodDays` entry not found; `enabledMcpjsonServers`, `disabledMcpjsonServers`, `deniedMcpServers` known only from index lines (`allowedMcpServers` merge and lock now sourced in fact 61a). Settings-example page: NOT opened.
5. Lesson 3.2's `lesson.md` EXISTS (confirmed 2026-11-27 by file search). Round-1 review reported its tool names match; not re-compared in this pass. 3.1 resources.md not read.
6. Warning `... has a wildcard before the rest of the command`: only its presence in the errors page message table is sourced; its trigger was not read (fact 27). OPEN.
7. Sandboxing page: strict-mode section CONFIRMED (fact 39). Unread: per-command allowed domains and the "Repository settings under an admin-required sandbox" list.
8. Hooks page: read 0 to 200,000 of 301,722; PermissionDenied section and later events not read.
9. Monitoring page: read 0 to 100,000 of 183,752; `source` values other than `"config"` named but not defined.
10. Agent SDK `setting_sources` default: only "the `project` setting source is enabled ... for default `query()` options". The "Server-side classifier review" section of the permission-modes page was not seen.
11. Env-vars page: tail after about `CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL` not read; settings-reference section "variables-claude-code-ignores-in-env" not opened.
12. Dependencies tab: see fact 31 for exact wording.
13. The audit's auto-mode model requirement and the sandbox key names were verified.

14. (2026-11-27 fix pass) The sandboxing fetch for facts 35 and 32 covered characters 0 to 100,000 of 111,990; the tail was not re-read. The managed-settings page does not say how to recover from an unparseable file (fact 103); the `sudo` advice is in section 7 only.

Older notes below are history; where they differ from the list above, the list wins.
- (Closed) The final ~22,000 characters of the permission-modes page were read in an earlier run (critical paths, Remove-Item, time limits). Some sub-sections not reproduced by the summariser (restricted mode, background sessions, `claude agents`) were not seen.
- The `/permissions` dialog is now confirmed in text on the permissions page (lists rules and the source file) and on auto-mode-config (Auto mode tab, Recently blocked tab, press `r`). Exact screen layout in a live session is still unseen.
- The exact runtime denial text for a denied Bash call is still not found. The permission-modes page says it quotes no such string; the errors page was read only for its first 100,000 of 650,785 characters (message table only). Only `Permission to use mcp__workspace__bash has been denied.` (Cowork) is sourced.
- Sandboxing page: last ~12,000 characters (including sections on the unsandboxed retry and strict mode, per-command allowed domains) not read; the exact definition of "Strict sandbox mode" is therefore linked, not quoted (see fact 39).
- Settings reference: the full entry for `cleanupPeriodDays` was not found in the windows read; `enabledMcpjsonServers`, `disabledMcpjsonServers`, `allowedMcpServers`, `deniedMcpServers` are known only from their index lines; `allowManagedPermissionRulesOnly` full description was read in two partial pieces. The settings-example page was still not opened.
- Hooks page: read 0 to 200,000 of 301,722 characters; the PermissionDenied decision section and later events were not read. The audit's claim of "34 hook events" belongs to 4.4 and was not checked here.
- Monitoring page: read 0 to 100,000 of 183,752 characters; definitions of `source` values other than `"config"` (`"hook"`, `"user_permanent"`, `"user_temporary"`, `"user_abort"`, `"user_reject"`) are named but not defined in what was read.
- Agent SDK `setting_sources` default is stated only as "the `project` setting source is enabled ... for default `query()` options"; the full default list was not seen. The auto-mode "classifier inputs" and "default blocks" come from the permission-modes page summary, and the server-side classifier section ("Server-side classifier review") was not seen.
- The audit's auto-mode model requirement and the sandbox key names were verified.

Updates 2026-11-27 (fix pass):
- "Settings via environment variables": the earlier note "nothing found" is withdrawn. https://code.claude.com/docs/en/env-vars was opened and covers the mapping (facts 97 to 101). Not read: the last part of that page after about `CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL` (the page is 194,775 characters), and the linked settings-reference section "variables-claude-code-ignores-in-env". The page names no environment variable paired with `permissions.allow`, `permissions.deny` or `permissions.defaultMode` in the parts read.
- Strict sandbox mode: the link between `allowUnsandboxedCommands: false` and "Strict sandbox mode" is now confirmed on the sandboxing page (fact 39); the hedge in fact 39 and in the "Could not verify" bullet above about the sandboxing page's last ~12,000 characters is closed for that section. The rest of the sandboxing page tail (per-command allowed domains, "Repository settings under an admin-required sandbox" list) was not read.
- Dependencies tab: the page does not say the tab reports a missing `bubblewrap` or `socat` as a startup failure; see fact 31 for the page's exact wording on both the tab and the startup fallback. Correction: the same page also says the tab "lists which of `ripgrep`, `bubblewrap`, `socat`, and the seccomp filter your platform lacks", so the tab does list them, and the tab is the only tab when the sandbox cannot start.
