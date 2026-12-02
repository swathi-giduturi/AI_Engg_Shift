# Cheat sheet 3.4 — Settings, permission modes and permission rules

**What it is:** settings files hold allow / ask / deny rules and a permission mode; Claude Code (not the model) enforces them on every tool call.

Maturity: core is **Established**. `auto` mode (background classifier) and the `permissions.block*OutsideWorkingDirectories` keys are **Emerging** (version-gated). Examples in the lesson are "Not run by the content team" — verify in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Settings file | Strict JSON file Claude Code reads; this topic uses its `permissions` section |
| Scope | Which file, and who it applies to: User, Shared project, Project local, Managed |
| Precedence | Which file wins for single-value keys: managed > `--settings` > local > shared > user |
| Permission rule | String `Tool` or `Tool(specifier)`, e.g. `Bash(npm run build)` |
| allow / ask / deny | Run without approval / prompt / block |
| Bare deny | `Bash` alone: removes the tool from Claude's context entirely |
| Scoped deny | `Bash(rm *)`: tool stays, matching calls blocked when attempted |
| Anchor | Start of a Read/Edit path (`//`, `~/`, `/`, `./`) deciding where it is measured from |
| Permission mode | Session-wide default for anything no rule covers |
| Working directory | Folder where you launched Claude; extend with `--add-dir`, `/add-dir`, `permissions.additionalDirectories` |
| Workspace trust | Dialog; project `allow` rules and `additionalDirectories` apply only after you accept (exception: `.claude/settings.local.json` allow rules apply without it while the file stays untracked by git) |
| Protected paths | `.git`, `.claude`, `.vscode`, `.idea`, `.husky`, `.gitconfig`, `.bashrc`, `.mcp.json` etc.; allow rules do not pre-approve writes |

## 2. How it works

1. Settings load from all scopes (`/status`, `Setting sources` line, shows which).
2. Workspace trust: before accepting, project `allow` is off; `deny` and `ask` already apply. Exception: `.claude/settings.local.json` allow rules apply without trust while untracked by git.
3. Bare denies remove tools from context.
4. Mode set: `--permission-mode` flag, then `permissions.defaultMode`, then built-in default.
5. Model requests a tool call; Claude Code decides.
6. **Deny** checked first (any scope; compound command: one matching subcommand is enough).
7. **Ask** next (prompts; in `dontAsk` it becomes a denial).
8. **Allow** last (compound command: every subcommand must be allowed).
9. No match: fixed read-only commands run; otherwise the mode decides (`default` prompts, `dontAsk` denies, `acceptEdits` accepts edits in the working directory or `additionalDirectories`).
10. Edits to settings apply mid-session without restart.

```text
Precedence (high -> low): Managed > --settings > .claude/settings.local.json
                          > .claude/settings.json > ~/.claude/settings.json
Single-value keys: higher wins.  List keys (permissions.allow...): MERGED.
```

## 3. Syntax and commands

Scopes and files: `~/.claude/settings.json` (user), `.claude/settings.json` (shared, commit), `.claude/settings.local.json` (you, this project), `managed-settings.json` (org).

Project settings, from the lesson:

```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "permissions": {
    "defaultMode": "default",
    "allow": ["Bash(npm run lint)", "Bash(npm run test *)", "Bash(git commit *)"],
    "deny": ["Read(./.env)", "Read(./.env.*)", "Bash(git push *)"]
  }
}
```

Modes (`permissions.defaultMode` or flag):

```bash
claude --permission-mode plan    # also: dontAsk, manual, bypassPermissions
claude --permission-mode dontAsk
```

| Mode | Does |
|---|---|
| `default` (Manual) | Prompts before most edits, shell, network |
| `acceptEdits` | Auto-accepts edits + `mkdir`/`touch`/`mv`/`cp` in the working directory or `additionalDirectories` |
| `plan` | Read-only exploring until you approve a plan |
| `auto` (Emerging) | No routine prompts; classifier checks actions |
| `dontAsk` | Auto-denies anything that would prompt; allow-listed tools and working-dir reads still run |
| `bypassPermissions` | Skips prompts; containers/VMs only |

Wildcards and anchors:

```text
Bash(ls *)  -> ls, ls -la (not lsof)     Bash(ls*)  -> also lsof
Bash(git log *) only git log             Bash(git *) every git command
Bash(ls:*) = trailing-wildcard form
//path = filesystem root   ~/path = home   /path = settings source
path or ./path = cwd
MCP: mcp__<server>__*  or  mcp__<server>__<tool>  (no parentheses on allow)
```

Other keys: `permissions.disableBypassPermissionsMode`, `permissions.disableAutoMode` = `"disable"`; `permissions.blockReadsOutsideWorkingDirectories` (v2.1.257+), `permissions.blockWritesOutsideWorkingDirectories` (v2.1.314+).

Diagnose: `/status` (loaded files), `/permissions` (rules + source file; layout unconfirmed), `claude doctor` (rejected entries), `/config`, `claude --version`.

### 3b. Added 2026-11 (deepening)

**More rule forms:** `Agent(Explore)` (deny to switch off a subagent); `Tool(param:value)` in deny/ask only, one param, not on `command`/`file_path`/`path`/`notebook_path`/`url` (bypassable by a compound command) (`Bash(run_in_background:true)`, `Agent(model:opus)`); `WebFetch(domain:example.com)`, `*.example.com` (subdomains, not apex), `domain:*` (all); MCP `mcp__srv__*` / `mcp__srv__tool`, `my.server` becomes `my_server`; `Cd(path)`, `PowerShell(...)`.

**Flags:** `--allowedTools` adds allow (no restriction); `--disallowedTools` adds deny (bare name removes tool; `"*"`, `"mcp__*"`); `--tools "Bash,Edit,Read"` limits built-ins only (not MCP); `--permission-mode`; `--permission-prompts none`; `--settings <json|file>`; `--setting-sources user,project,local`; `CLAUDE_CONFIG_DIR`. `claude -p` with no mode starts in `default` (v2.1.302+).

**Sandbox** (off by default; `/sandbox` or `sandbox.enabled: true`): OS limits on Bash/PowerShell/Monitor processes only (not Read/Edit/Write, MCP, hooks). macOS Seatbelt; Linux/WSL2 `bubblewrap` + `socat`; native Windows unsandboxed. Defaults: write only working dir + temp; reads most of the machine (incl. `~/.ssh`); network via proxy, empty allowlist; env vars inherited. Host outside `allowedDomains`: the mode decides (`default`/`acceptEdits` prompt, one approval opens it; `dontAsk` refuses; `bypassPermissions` allows; `auto` refuses unless the classifier approved); only `strictAllowlist`, `allowManagedDomainsOnly` or `deniedDomains` refuse in every mode. `strictAllowlist` works only in user, managed or `--settings` settings; in a repo's `.claude/settings.json` or `.local.json` it has no effect. With it on, a repo's `allowedDomains`, proxy ports and `WebFetch(domain:...)` allow rules are ignored, so supply the allowlist from the same user, managed or `--settings` source. Also outside the sandbox: plugin monitors, LSP servers, mods, command hooks, local MCP servers; `denyRead` does not stop Read, `allowedDomains` does not limit WebFetch. Keys: `filesystem.denyRead/allowRead/allowWrite/denyWrite`, `network.allowedDomains`, `failIfUnavailable`, `allowUnsandboxedCommands: false`, `excludedCommands`, `credentials.files/envVars` (`deny`|`mask`). Trial: `claude --settings '{"sandbox": {"enabled": true, "allowUnsandboxedCommands": false}}'`.

**Auto mode:** classifier sees your messages, non-read-only tool calls, CLAUDE.md (not tool results). deny/ask rules checked first. Broad allows (`Bash(*)`, `Bash(python*)`) dropped while in auto. `autoMode` block (`environment`, `allow`, `soft_deny`, `hard_deny`, `"$defaults"`) only in user/managed/`--settings`. Commands: `claude auto-mode defaults|config|critique|reset`.

**Never auto-approved, even in `bypassPermissions`:** explicit `ask` rules; `AskUserQuestion`; critical-path `rm`/`rmdir` (`/`, `/usr`, home, working dir and parents); reads/writes outside working dirs when the block keys are on. Cannot enter bypass from a session started without it; refuses root/sudo.

**Managed settings:** macOS `/Library/Application Support/ClaudeCode/managed-settings.json`; Linux/WSL `/etc/claude-code/managed-settings.json`; Windows `C:\Program Files\ClaudeCode\managed-settings.json`. Drop-ins in `managed-settings.d/*.json` (alphabetical). Routes: server-managed, MDM/registry, file. `managedSourcesBehavior`: `first-wins` (default) or `merge`. `allowManagedPermissionRulesOnly: true` ignores user/project/local/`--settings` rules and `--allowedTools`. `denyInsteadOfPrompting` (user/managed/`--settings`, not a repo). Check `/status`. A managed file that cannot be parsed stops Claude Code from starting (team advice: fix it or remove it with `sudo`).

**Other settings keys:** `env`, `model`, `apiKeyHelper`, `hooks`, `statusLine`, `attribution` (`includeCoAuthoredBy` deprecated), `outputStyle`, `cleanupPeriodDays`, `enableAllProjectMcpServers`, `disableAllHooks`, `allowManagedHooksOnly`.

**Hook decisions (PreToolUse):** `hookSpecificOutput.permissionDecision` = `allow|deny|ask|defer`; multiple hooks: deny > defer > ask > allow. Hook allow never beats deny/ask rules. Exit 2 blocks even with an allow rule. Exception: a mod's `tool.check` approval can override a hook block and some denies unless managed settings, `managed-mcp.json` or a Team/Enterprise `/login` is present.

**Audit:** `CLAUDE_CODE_ENABLE_TELEMETRY=1` + `OTEL_LOGS_EXPORTER`; event `claude_code.tool_decision` (`tool_name`, `decision` accept/reject, `source`).

**SDK:** order hooks, deny, ask, mode, allow, `canUseTool`. Include `"project"` in `setting_sources`. `allowed_tools` does not restrict under bypass; use `disallowed_tools`.

## 4. Decision rules

- Use `Edit(...)` for write protection, not `Write(...)`; use `Read(...)` instead of `Grep`/`Glob` rules.
- Use `Bash(git commit *)` (star after subcommand), not `Bash(git *)`.
- Use a deny for "never", not `CLAUDE.md` or prompt text; those are not enforced.
- Use `dontAsk` plus a short allow list for unattended runs; not `bypassPermissions`.
- Use a bare tool deny only if the agent can lose the whole tool; use a scoped deny otherwise.
- Put deny rules in shared `.claude/settings.json`; personal allows in `.claude/settings.local.json` (add to `.gitignore` if hand-made).
- Use `auto` / `bypassPermissions` via user settings, managed settings or flag only; not project settings.
- Do not rely on rules alone for secrets: add a PreToolUse hook (topic 4.4) and sandboxing (topic 10.5).
- Sandbox plus a `Read(...)` deny: the sandbox does not cover the file tools.
- Set `sandbox.failIfUnavailable: true` and `allowUnsandboxedCommands: false` for firm sandboxing.
- Unattended: narrow allow + `dontAsk` or `denyInsteadOfPrompting`; never `bypassPermissions`.
- Org policy: managed deny + `disableBypassPermissionsMode` + `allowManagedPermissionRulesOnly`.

## 5. Common mistakes

- `//` comment or trailing comma → remove; strict JSON ("Settings Error", no rules apply).
- `Write(path)` / `Glob` / `Grep` path rule → use `Edit(...)` / `Read(...)`.
- `Read(/etc/passwd)` as absolute → use `Read(//etc/passwd)`.
- `Bash(ls*)` or `Bash(git *)` too wide → space before `*`, star after the subcommand.
- Narrow allow inside broad deny (`aws s3 ls` vs `aws *`) → narrow the deny.
- Treating a Bash deny as a boundary (`git -C . push`, `/usr/bin/curl`, `sh -c`) → sandbox or PreToolUse hook.
- Guardrail only in `CLAUDE.md` → write a deny rule.
- `defaultMode: auto/bypassPermissions` in project file → ignored; use user/managed or flag.
- Project allow ignored before trust or in `claude -p` → accept trust dialog (stderr: `this workspace has not been trusted`).
- `.claudeignore` to hide files → no effect; use `Read(...)` deny.
- Allow rule for `.git`/`.claude` write → by design not pre-approved; approve by hand.
- Typo or parentheses on `mcp__` allow → fix name (`matches no tool · check for typos`).
- Testing a block without `/status` → confirm `Setting sources` lists the file first.

## 6. Numbers and limits

- Four scopes; three rule lists; six permission modes (lesson, resources.md).
- Version gates: `blockWritesOutsideWorkingDirectories` v2.1.314+; `blockReadsOutsideWorkingDirectories` v2.1.257+; before v2.1.257 `bypassPermissions` worked from any file (settings/permissions docs).
- Latest npm version when researched: 2.1.332 (registry, 2026-11-25).
- Read-only commands that always run: `ls`, `cat`, `echo`, `pwd`, `head`, `tail`, `grep`, `find`, `wc`, `which`, `diff`, `stat`, `du`, `cd`, read-only `git`; set not configurable.
- Compound separators: `&&`, `||`, `;`, `|`, `|&`, `&`, newlines.
- Read/Edit deny covers built-in file tools, redirects, `cat`/`head`/`tail`/`sed`/`tee`; not Python/Node scripts or `grep -r pattern .`. The writes-outside key does not limit shell commands.
- Not verified by authors: exact Bash denial wording, `/permissions` screen layout, `cleanupPeriodDays` full entry. (Sandbox strict mode is now confirmed: `allowUnsandboxedCommands: false` is shown as "Strict sandbox mode" in `/sandbox` Overrides.)
- Added versions: `denyInsteadOfPrompting` v2.1.319+, `--permission-prompts` v2.1.259+, `manual` v2.1.200+, `-p` starts in `default` v2.1.302+, `managedSourcesBehavior: "merge"` v2.1.242+, `auto` default start v2.1.283+, critical-rm countdown v2.1.281+, `CLAUDE_CODE_EVEN_MORE_DANGEROUSLY_SKIP_PERMISSIONS` v2.1.311+, WebFetch wildcards v2.1.172+.
- Auto mode fallback: 3 blocks in a row or 20 total, then prompts resume (fixed).

## 7. Interview one-liners

- **How does Claude Code decide if a call runs?** The model only requests; Claude Code checks deny, then ask, then allow (first match wins, specificity ignored), then the mode decides.
- **What do you commit for a team repo?** Deny rules and a short exact-command allow list in `.claude/settings.json`, `defaultMode` `default`, personal allows in the local file, then test and keep the transcript.
- **Is `.env` safe with `Bash(curl *)` and `Read(./.env)` denied?** No: a Bash deny matches text (`/usr/bin/curl`, `sh -c`), and scripts or `grep -r` bypass Read deny; add sandboxing and a PreToolUse hook.
- **How do you run with nobody at the keyboard?** `dontAsk` with an allow list covering the whole job; deny rules stay; `claude -p` ignores untrusted project allow rules; not `bypassPermissions`.
- **A rule "does nothing" — debug?** `/status` for loaded file, startup errors and `claude doctor`, then known mistakes (Write rule, `/` anchor, wildcard, allow in deny), other scopes, trust, mode.

## 8. Explain it back

Answer in your own words before checking the lesson (lesson section 9):

1. `Bash(git *)` in project `allow`, `Bash(git push *)` in user `deny`, Claude runs `git push origin main`: what happens, and which two rules explain it (list keys merge across files; deny, then ask, then allow)?
2. A teammate says denying `Bash(curl *)` and `Read(./.env)` stops secrets leaving. Give two ways this is wrong and what closes each gap.
3. Rule versus mode, and how to prove to a reviewer that reading `.env` is blocked (starting mode, what to check first, what evidence to keep).

## 9. Links

Added 2026-11: sandboxing https://code.claude.com/docs/en/sandboxing; auto mode config https://code.claude.com/docs/en/auto-mode-config; managed settings https://code.claude.com/docs/en/managed-settings; CLI reference https://code.claude.com/docs/en/cli-reference; Agent SDK permissions https://code.claude.com/docs/en/agent-sdk/permissions; monitoring https://code.claude.com/docs/en/monitoring-usage; hooks https://code.claude.com/docs/en/hooks.


- Configure permissions (Essential, 60 min): https://code.claude.com/docs/en/permissions
- Settings files and precedence (Essential, 30 min): https://code.claude.com/docs/en/settings
- Permission modes (Essential, 25 min): https://code.claude.com/docs/en/permission-modes
