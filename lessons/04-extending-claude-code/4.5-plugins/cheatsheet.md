# Cheat sheet 4.5: Plugins, packaging and sharing extensions

**What it is:** a plugin is a directory of skills, agents, hooks, MCP servers or other components that Claude Code installs and loads as one unit.
**Maturity:** **Emerging** (the parts inside are Established; packaging and sharing is still changing, so check the docs). All code in the lesson is a learning prototype, "not run by the content team".

## Key terms

| Term | Meaning |
|---|---|
| Plugin | Directory of extensions, installed and loaded as one unit |
| Manifest | `.claude-plugin/plugin.json`. Only `name` is required; the file itself is optional |
| Marketplace | Directory or repo with `.claude-plugin/marketplace.json`. "A catalog, not a hosted store". Needs `name`, `owner`, `plugins` |
| Namespace | Plugin name as prefix on skills and agents: `/devkit:review-notes`, `devkit:reviewer`. Hooks have no prefix |
| `${CLAUDE_PLUGIN_ROOT}` | Absolute path of the installed plugin. Changes on update, so no state there |
| `${CLAUDE_PLUGIN_DATA}` | Folder that survives updates (`~/.claude/plugins/data/<id>/`) |
| `${CLAUDE_PROJECT_DIR}` | Project root |
| Scope | user / project / local: where the install is recorded |
| `--plugin-dir` | Loads a plugin for one session only, no install |

## How it works (package, test, install)

1. Create the plugin folder with `.claude-plugin/plugin.json`.
2. Copy `commands`, `agents`, `skills` from `.claude/` to the plugin root.
3. Move the `hooks` object from `.claude/settings.json` into `hooks/hooks.json`, with a top-level `"hooks"` key.
4. Rewrite hook script paths to `${CLAUDE_PLUGIN_ROOT}/scripts/...`.
5. `claude plugin validate ./devkit`, then `claude --plugin-dir ./devkit` (`/reload-plugins` after edits).
6. Put it in a local marketplace, `marketplace add`, then install as `plugin@marketplace`.
7. Delete the originals, or hooks run twice.

Standard layout:

```text
devkit/
  .claude-plugin/plugin.json     (only this file in that folder)
  skills/<name>/SKILL.md   commands/   agents/
  hooks/hooks.json   .mcp.json   bin/   scripts/ (convention only)
```

Local marketplace is read in place (no cache). Only hosted (git, remote) marketplaces copy into `~/.claude/plugins/cache/`.

## Syntax and commands

```json
{ "name": "devkit", "description": "Lab 4 starter kit: skill, command, subagents, hooks",
  "version": "1.0.0", "author": { "name": "Your Name" } }
```

```json
{ "hooks": { "PreToolUse": [ { "matcher": "Bash", "hooks": [
  { "type": "command",
    "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/block-rm-rf.sh\"" } ] } ] } }
```

```json
{ "name": "devkit-marketplace", "owner": { "name": "Your Name" },
  "plugins": [ { "name": "devkit", "source": "./plugins/devkit" } ] }
```

```bash
claude plugin validate ./devkit            # --strict also fails on warnings
claude --plugin-dir ./devkit
claude plugin marketplace add ./devkit-marketplace
claude plugin install devkit@devkit-marketplace --scope local
claude plugin list
claude plugin details devkit               # component inventory, Always-on tokens
```

```bash
claude plugin uninstall devkit@devkit-marketplace
claude plugin marketplace remove devkit-marketplace
chmod +x scripts/*.sh
```

Scopes: user `~/.claude/settings.json`; project `.claude/settings.json` (committed); local `.claude/settings.local.json`. Local overrides project overrides user. Shell install defaults to **user**.

## Decision rules

- Use a plugin when you want to bundle several pieces, share a setup, install in many projects, or publish versioned releases. Not when files serve one project or only you: keep them standalone in `.claude/`.
- Use `--scope local` when testing (you, this repo only). Not the default, which goes to user scope and shows up in every project.
- Use `--plugin-dir` or a zip when you need no marketplace. Use a marketplace when people should install by name and update by command.
- Use `skills/` for new plugins. `commands/` is the older form.
- Put instructions in a skill, not a root `CLAUDE.md` (not loaded as context).
- Move agent logic for `permissionMode`, `hooks`, `mcpServers`, `initialPrompt` into plugin hooks or MCP config (ignored in agent frontmatter).
- Review `hooks/hooks.json`, `.mcp.json` and `bin/` before installing anything. This topic installs only your own local files; never push or publish without deciding yourself.

## Common mistakes

- Components inside `.claude-plugin/` -> move to plugin root, `/reload-plugins`.
- `hooks.json` without top-level `"hooks"` -> add the wrapper (error: `Couldn't load hooks from <path>`).
- Hook runs twice -> delete originals and the settings `hooks` object.
- Hook path breaks after install -> `${CLAUDE_PLUGIN_ROOT}/scripts/...`, quoted.
- Script not executable -> `chmod +x scripts/*.sh`.
- `--plugin-dir` on marketplace root -> point at the folder with `.claude-plugin/plugin.json`.
- Marketplace entry `name` differs from manifest `name` -> make them equal.
- `source` folder missing (validate passes, install fails) -> fix the path.
- `..` in a path -> keep all paths inside the plugin or marketplace; manifest paths start with `./`.
- Reserved name (`claude-`, `anthropic-`, `anthropics-`, `cc-plugin-` prefixes) -> rename.
- Edit without version bump (hosted) -> bump `version` or omit it.
- Forgot `--scope` -> reinstall with `--scope local`.

Debug: `/plugin` Errors tab, `claude plugin validate`, `claude --debug` (log in `~/.claude/debug/<session-id>.txt`).

## Deeper reference (added 2026-11, deepening)

Plugin source types in a marketplace entry (`"source": { "source": "<type>", ... }`):

| Type | Fields |
|---|---|
| relative path | string starting `./` |
| `github` | `repo`, `ref`, `sha` |
| `url` | full git URL (not `owner/repo`), `ref`, `sha` |
| `git-subdir` | `url`, `path`, `ref`, `sha` (partial clone) |
| `npm` | `package`, `version`, `registry` (install scripts never run) |
| `archive` | `https` `url`, `sha256` (mismatch refused) |
| `command` | `command`, `timeout`, `mode` (asks `Run this command now? [y/N]`) |

- `sha` = full 40-char commit; wins over `ref`. Computed version: manifest `version`, then entry `version`, then 12-char SHA or digest (`unknown` for non-git dir and `npm`). `plugin.json` version wins over the entry.
- Bare-`url` marketplace + relative entries = install fails. `strict: false` + components in entry = `conflicting manifests`.
- Marketplace pin: set source `ref` to a full SHA (v2.1.324+).

Other components: `.mcp.json` (tools are `mcp__plugin_<plugin>_<server>__<tool>`); `.lsp.json` (`command` + `extensionToLanguage` required; `validate` does not read it; binary not installed for you); `bin/` on Bash PATH (not on claude.ai); `userConfig` (`type`, `title`, `description` required; `sensitive` goes to credential store; `${user_config.KEY}` or `CLAUDE_PLUGIN_OPTION_<KEY>`; `install --config KEY=VALUE`; shell-form hooks reject it).

Team rollout: `extraKnownMarketplaces` + `enabledPlugins` in `.claude/settings.json` (or managed settings). Three facts: marketplace registered (trusted folder only), plugin enabled, plugin installed (`--scope project`, each person). Policy: `strictKnownMarketplaces`, `blockedMarketplaces`, `disableSideloadFlags`. Opt out locally with `false` in `.claude/settings.local.json`.

Hosting: `/plugin marketplace add owner/repo#ref`; private repos use existing git credentials (no token field); auto-update off for third-party marketplaces; `renames` map (append-only) instead of renaming; `forceRemoveDeletedPlugins`; separate marketplaces for channels and audiences.

CI and release:

```bash
claude plugin validate ./my-plugin --strict --json   # exit 0 pass, 1 fail, 2 validator error
claude plugin tag ./my-plugin --dry-run              # tag <name>--v<version>
claude plugin eval . --trust-plugin --threshold 0.8 --max-cost-usd 20   # costs tokens
```

- `eval`: 6 grader types (`regex`, `tool_used`, `tool_order`, `file_exists` free; `llm`, `baseline` cost). 3 runs per arm. Exit 2 = partial. Closest to Experimental.
- CI env: `CLAUDE_CODE_SYNC_PLUGIN_INSTALL=1`, `CLAUDE_CODE_PLUGIN_SEED_DIR`, `CLAUDE_CODE_PLUGIN_CACHE_DIR`.
- SDK: `plugins=[{"type": "local", "path": "./my-plugin"}]`; missing path is skipped silently; check `init` message `plugins`, `plugin_errors`.
- Third-party review: `marketplace list`, `/plugin` Will install, read `hooks/hooks.json`, `.mcp.json`, `bin/`, `--plugin-dir <dir> plugin details <name>`. Pin with `sha`/`sha256`.
- Not covered by official pages read: semver or changelog practice (team advice only), ready-made CI workflow file.

## Numbers and limits

- Newer gates: `validate --json` v2.1.259+; `eval` v2.1.269+; `userConfig` `options` v2.1.271+; `configure`/`--config` v2.1.285+; `engines` v2.1.323+.
- Archive limits: 256 MiB download, 120 s, 5 redirects. Old cache versions removed after 14 days.

Source: lesson.md section 2 and resources.md.
- `--plugin-dir ./plugins` (folder of plugins): v2.1.265 or later.
- `claude plugin install <plugin> --marketplace <source>` from shell: v2.1.292 or later (in-session v2.1.275+, per resources.md).
- `CLAUDE_CODE_PLUGIN_DIRS` env var: v2.1.280 or later (resources.md). MCP checks in validate: v2.1.281 or later (resources.md).
- Only `name` is required in the manifest. Public directory submission needs a paid claude.ai plan (out of scope).
- Hooks: exit code `2` blocks a `PreToolUse` call; other non-zero codes do not (lesson, from 4.4).

## Interview one-liners

1. **When a plugin?** To share, install in many projects or version releases. Not while files serve one project or only you.
2. **Packaging steps?** Manifest, copy components, hooks into `hooks/hooks.json` with the `"hooks"` key, `${CLAUDE_PLUGIN_ROOT}` paths, validate, `--plugin-dir`, local marketplace, install, delete originals.
3. **Works with `--plugin-dir`, fails after install?** Installed plugins are copied to a cache, so check paths (use `${CLAUDE_PLUGIN_ROOT}`). A passing `claude plugin validate` does not guarantee install works (e.g. a missing source folder), and the fresh-repo test does not prove cache-copy paths.
4. **Security risk?** A plugin runs arbitrary code with your user rights. Hooks run outside the sandbox, and permission rules cover Claude's tool calls, not plugin code. Read hooks, `.mcp.json`, `bin/`; use `plugin details`.
5. **Versioning?** Permanent name; avoid renaming (change the label with `displayName`; if you must rename, add a `renames` entry to marketplace.json, else installs break with `Plugin "<name>" not found in marketplace`). If `version` is set, bump every release or `update` says already latest. Or omit it (git marketplace uses commit SHA). Run `validate --strict`.

## Links

- Create a plugin: https://code.claude.com/docs/en/plugins/create.md
- Components: https://code.claude.com/docs/en/plugins/components.md
- Security: https://code.claude.com/docs/en/plugins/security.md
