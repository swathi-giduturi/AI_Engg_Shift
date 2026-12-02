# 4.5 Plugins: packaging and sharing extensions

**Outcome:** you can package the Lab 4 kit as a plugin, install it in a fresh repository and show it works.

**Maturity:** **Emerging.** The pieces inside a plugin (skills, subagents, hooks) are Established. The packaging and sharing layer is Emerging: the docs were reorganised under `/docs/en/plugins/`, many features have minimum-version gates, and marketplace rules are still changing. Check the docs before relying on a detail. (Rating from the content team's reading of the plugin pages; see Sources.)

**Cost note:** local plugins need no package, API key or extra account. You pay only your normal Claude Code use. ([publish](https://code.claude.com/docs/en/plugins/publish.md))

**Safety rule for this topic.** You install only from your own local files. You do not push, post or publish anything. If a step would do that, stop and decide it yourself first.

---

## 1. Why this matters

**In the job description**

- **R2** — "Build custom tools, subagents, skills, slash commands, hooks, and MCP servers..." A plugin is how you ship those pieces together so another person or project can use them.
- **R9** — "Document patterns and mentor engineers on effective agentic development practices" (line R9 in `curriculum/JD.md`). A plugin is a way to turn a working pattern into something a teammate can install, with a README and versioned releases. The fit is indirect: the JD line is about documenting and mentoring, and packaging is one way to share what you document.

**In real systems**

A plugin is "a directory of skills, agents, hooks, MCP servers, or other components that Claude Code installs and loads as one unit". ([overview](https://code.claude.com/docs/en/plugins))

Skills, subagents, hooks and MCP servers all work on their own. Use a plugin when you want to package several as one unit, share a setup, install it in many projects, or publish versioned releases. Keep them standalone while they serve one project or only you. ([overview](https://code.claude.com/docs/en/plugins), [create](https://code.claude.com/docs/en/plugins/create.md))

---

## 2. Prerequisites

You need four earlier topics.

- **4.1 Skills.** A skill is `skills/<name>/SKILL.md` with frontmatter and a body.
- **4.2 Slash commands.** A command is a Markdown file, the older form of a skill.
- **4.3 Subagents.** A subagent is a Markdown file with frontmatter, kept in `agents/`.
- **4.4 Hooks.** A hook runs a script at a lifecycle event. Exit code `2` blocks a `PreToolUse` call. Hooks use `jq` to read JSON on stdin.

Through them you also have 3.1 (Claude Code installed and signed in) and 3.4 (settings files).

**Before you start, run `claude --version`.** Some commands need a minimum version: `claude plugin install <plugin> --marketplace <source>` from the shell needs v2.1.292 or later; `--plugin-dir ./plugins` (a folder of plugins) needs v2.1.265 or later. ([create](https://code.claude.com/docs/en/plugins/create.md), [install](https://code.claude.com/docs/en/plugins/install.md)) You also need `jq` (`brew install jq`) and `chmod +x` on your hook scripts. ([components](https://code.claude.com/docs/en/plugins/components.md))

**No Lab 4 kit yet?** Section 5 gives a small starter kit (one skill, one command, two subagents, three hooks). Use it as a fallback if your 4.1-4.4 work is missing or broken. If you have your own files, use those and keep their names.

---

## 3. Concept in plain English

One idea at a time.

### 3.1 Plugin

A **plugin** is a directory that bundles extensions. Claude Code installs and loads it as one unit. ([overview](https://code.claude.com/docs/en/plugins))

### 3.2 Manifest

The **manifest** is the file `.claude-plugin/plugin.json`. It describes the plugin. Only `name` is required. The manifest is even optional: without it, Claude Code loads components from the standard layout and names the plugin after the directory. ([manifest](https://code.claude.com/docs/en/plugins/manifest-reference.md))

Fields we use:

| Field | Meaning |
|---|---|
| `name` | Required. Kebab-case (lowercase words joined by `-`). It becomes the prefix for every component. No spaces, `@`, `:` or path separators. |
| `description` | Text shown in `/plugin`. |
| `version` | Optional. If set, users stay on that version until you change it. Caveat: a plugin loaded in place from a marketplace added from a local path is not pinned by version. In this lesson's local loop, edits take effect at the next session start or after `/reload-plugins`. The pin matters for hosted marketplaces. |
| `author` | An object. `name` is required inside it. |

Other fields exist: `displayName`, `homepage`, `repository`, `license`, `keywords`, `userConfig`, `dependencies`, `defaultEnabled`. ([manifest](https://code.claude.com/docs/en/plugins/manifest-reference.md))

Avoid reserved names. A plugin name starting with `claude-`, `anthropic-`, `anthropics-` or `cc-plugin-` fails validation. ([manifest](https://code.claude.com/docs/en/plugins/manifest-reference.md))

### 3.3 Standard layout

Components sit at the plugin root. ([create](https://code.claude.com/docs/en/plugins/create.md), [components](https://code.claude.com/docs/en/plugins/components.md))

| Path | Holds |
|---|---|
| `.claude-plugin/plugin.json` | The manifest. Nothing else goes in this folder. |
| `skills/<name>/SKILL.md` | Skills |
| `commands/` | Flat Markdown commands. The docs call this "the older form of skills. Use `skills/` for new plugins." |
| `agents/` | One Markdown file per subagent |
| `hooks/hooks.json` | Hooks |
| `.mcp.json` | MCP servers |
| `bin/` | Executables (put on the Bash tool PATH, see 3.11) |
| `.lsp.json` | Language servers (see 3.11) |
| `scripts/` | A convention only. Claude Code does not look for it. |

The most common mistake: "Only `plugin.json` goes inside `.claude-plugin/`. Components saved there don't load." ([create](https://code.claude.com/docs/en/plugins/create.md))

### 3.4 Namespacing

Plugin skills and agents get the plugin name as a prefix. The skill `skills/review/SKILL.md` in `my-plugin` runs as `/my-plugin:review`. An agent `reviewer` becomes `my-plugin:reviewer`. Hooks have no prefix. ([components](https://code.claude.com/docs/en/plugins/components.md))

The "no prefix" point for hooks matters in section 4.

### 3.5 Path variables

A plugin installed from a hosted marketplace is copied into a cache and loaded from there (a local-path marketplace is read in place, see section 4), so a path that reaches outside the plugin directory points at nothing. ([troubleshooting](https://code.claude.com/docs/en/plugins/troubleshooting.md)) Use these variables instead. ([manifest](https://code.claude.com/docs/en/plugins/manifest-reference.md))

- `${CLAUDE_PLUGIN_ROOT}`: absolute path of the installed plugin. It changes on update, so never store state there.
- `${CLAUDE_PLUGIN_DATA}`: a folder that survives updates (`~/.claude/plugins/data/<id>/`).
- `${CLAUDE_PROJECT_DIR}`: the project root.

They are substituted in hook commands, MCP/LSP config and skill, command and agent Markdown. They are **not** set in the environment of commands Claude runs through the Bash tool. ([manifest](https://code.claude.com/docs/en/plugins/manifest-reference.md))

### 3.6 Marketplace

A **marketplace** is a directory or repo with `.claude-plugin/marketplace.json`. It is "a catalog, not a hosted store". It needs a top-level `name`, `owner` and `plugins` array. Each plugin entry needs `name` and `source`. ([marketplaces](https://code.claude.com/docs/en/plugin-marketplaces)) A marketplace can live on your own disk. That is all we use.

### 3.7 Install scopes

| Scope | Who gets it | Stored in |
|---|---|---|
| user | every project on this machine | `~/.claude/settings.json` |
| project | everyone in the repo | `.claude/settings.json` (committed) |
| local | you, this repo only | `.claude/settings.local.json` |

Local overrides project, which overrides user. The shell command `claude plugin install` defaults to **user** scope. Pass `--scope local` or `--scope project` to change that. ([install](https://code.claude.com/docs/en/plugins/install.md))

### 3.8 Plugin source types (added 2026-11, deepening)

So far the marketplace entry used `"source": "./plugins/devkit"`. That is a **relative path**: the plugin lives inside the marketplace repo. A plugin entry's `source` can also be an object. Its own `source` key names the type. ([marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md))

Do not confuse two things. A **plugin source** says where one plugin comes from. A **marketplace source** says where `marketplace.json` itself comes from. This section is about plugin sources. Marketplace sources come in 3.10.

| Type | Fields | Use it for |
|---|---|---|
| relative path (a string) | must start with `./`; `"."` means the root | a plugin inside the marketplace repo |
| `github` | `repo` (`owner/repo`), `ref`, `sha` | a plugin in its own GitHub repo |
| `url` | `url`, `ref`, `sha` | any git repo, by full URL |
| `git-subdir` | `url`, `path`, `ref`, `sha` | one folder of another repo |
| `npm` | `package`, `version`, `registry` | a package in an npm registry |
| `archive` | `url`, `sha256` | a zip over HTTPS |
| `command` | `command`, `timeout`, `mode` | a folder printed by a command on the user's machine |

([marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md))

Details that cause real failures:

- **`url` vs `github`.** The `url` type takes a full git URL (`https://`, `http://`, `file://` or `git@`). It does not take `owner/repo` shorthand. `git-subdir` accepts a full URL or GitHub `owner/repo`. Over https or SSH it asks the server for a partial clone, so a plugin in a large monorepo installs without downloading the rest. ([marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md))
- **`npm`.** `package` is a registry name such as `@your-org/formatter`, a name with a version, or an https tarball link. `version` can be a version, a semver range or a dist-tag (omit it for `latest`). `registry` must be https unless it is your own default registry. The package's `preinstall` and `postinstall` scripts never run, and its dependencies are not installed during the fetch. Refused `package` values include a git address, a folder or `file:` path, an `npm:` alias, and tarball links on github.com, gist.github.com, gitlab.com, bitbucket.org or git.sr.ht. A `package` containing `..` gives `Invalid input`. ([marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md))
- **`archive`.** `url` must be `https://` and cannot point at a loopback, link-local or cloud-metadata host. `sha256` is 64 hex characters. When set, a download that does not match is refused ("Plugin archive integrity check failed"). Limits: download 256 MiB, 120 seconds, five redirects; extraction 100,000 entries, 512 MiB per file, 1 GiB total, compression ratio 50x. `validate` warns `Plugin "x" fetches its archive with a headersHelper but sets no sha256 pin`. ([host-marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md), [marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md))
- **`command`.** The command prints the plugin folder's absolute path as one line and exits 0 (printable ASCII, at most 500 characters, run through `sh` or `cmd.exe` from the home directory). `timeout` is 1 to 600 seconds, default 60. `mode` is `copy` (default; copied into the cache) or `link` (loaded in place; not on Windows). Claude Code shows the command and asks `Run this command now? [y/N]` (`-y/--yes` or `--accept-command <sha256>` accept non-interactively). It runs the command again once per session. Administrators can block these sources with `disableCommandPluginSources`. ([marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md), [cli-reference](https://code.claude.com/docs/en/plugins/cli-reference.md), [org](https://code.claude.com/docs/en/plugins/org.md))

Rule of thumb from the docs: use a relative path for a plugin inside the marketplace repo itself, and `git-subdir` for a subdirectory of another repo. ([marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md))

### 3.9 Pinning with `ref` and `sha`, and how a version is computed (added 2026-11, deepening)

`ref` is a branch or tag. The default is the repo's default branch. `sha` is a full 40-character lowercase commit SHA. If both are set, Claude Code checks out `sha`. On most hosts (GitHub, GitLab, Bitbucket) install still works if the `ref` branch or tag was later deleted, as long as the commit is reachable. Some servers (the docs name AWS CodeCommit) cannot fetch by SHA, so `ref` must still exist there. `ref` and `sha` are shared by `github`, `url` and `git-subdir`. ([marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md))

A plugin has a computed **version**. Update detection compares it. For every source type except `command`, Claude Code picks the first that applies ([loading](https://code.claude.com/docs/en/plugins/loading.md)):

1. `version` in the plugin manifest.
2. `version` in the marketplace entry.
3. Otherwise by source: `github`, `url`, `git-subdir` = commit SHA shortened to 12 characters; `archive` = SHA-256 digest shortened to 12; relative path inside a git-hosted marketplace = commit SHA; local directory not in git = `unknown`; `npm` = `unknown`.

`command` sources always use a hash of the command output (`<manifest version>-<hash>` if the manifest sets a version). If both `plugin.json` and the entry set `version`, `plugin.json` wins, and `validate` warns `Entry declares version "x" but <path>/plugin.json says "y". At install time, plugin.json wins`. ([loading](https://code.claude.com/docs/en/plugins/loading.md), [marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md))

To stop a `github` or `git` **marketplace** moving off a reviewed commit, set the marketplace source's `ref` to the full commit SHA (needs Claude Code v2.1.324 or later; refused for reserved official names). A plugin entry with its own remote source can still update, so pin it as well with `sha`. ([marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md))

### 3.10 Marketplace sources and entry fields (added 2026-11, deepening)

Marketplace source types (where `marketplace.json` comes from): `url` (a direct link to the file; fields `url`, `headers`, `headersHelper`), `git` (`url`, `ref`, `path`, `sparsePaths`), `github` (`repo`, `ref`, `path`, `sparsePaths`), `file`, `directory`, `settings` (an inline catalog) and `npm`. The `npm` marketplace source is declared but gives `NPM marketplace sources not yet implemented`. ([marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md))

Trap: a marketplace added as a bare `url` downloads only that one file. Relative-path plugin entries then cannot resolve, and install fails with `its marketplace entry path does not stay inside the marketplace directory`. Give each entry a `github`, `git-subdir` or `archive` source, or host the marketplace in a git repo. ([marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md), [host-marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md))

Entry field `strict` (default `true`) decides who owns the component list ([marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md)):

- No `plugin.json`: the entry is the manifest.
- `plugin.json` present and `strict: true`: the entry's `commands`, `agents`, `skills`, `outputStyles` and `themes` are appended. Its `hooks` matchers replace the manifest's, per event.
- `strict: false` plus any of those component fields in the entry: the plugin fails to load with `Plugin <name> has conflicting manifests: both plugin.json and marketplace entry specify components`.
- Entry `hooks` must be an inline object. A file path or array passes `validate` but fails at load with `not yet supported in a marketplace entry`.

Other `marketplace.json` fields: `metadata.pluginRoot` (bare names resolve under it; v2.1.239+), entry `engines` such as `{"claude-code": ">=2.1.400"}` (v2.1.323+; Claude Code v2.0.15 to v2.1.75 reject the whole marketplace if any entry has it), `defaultEnabled`, `category`, `tags`, `dependencies`, `relevance`, `headers`/`headersHelper`, `forceRemoveDeletedPlugins`, `renames`, `allowCrossMarketplaceDependenciesOn`. Unknown keys are ignored at load and reported as warnings by `validate`. The marketplace `name` may use letters, digits, `.`, `_` and `-`, and must start with a letter or digit. Many names are reserved (for example `claude-plugins-official`, `inline`, `skills-dir`, and names starting `claudeai-`). ([marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md))

### 3.11 More things a plugin can carry: MCP, LSP, `bin/`, `userConfig` (added 2026-11, deepening)

**MCP server** (a tool server, taught in module 5). Declare it in `.mcp.json` at the plugin root (the `mcpServers` wrapper is optional) or with the manifest `mcpServers` key. The manifest key accepts a path, an inline map, a `.mcpb` or `.dxt` bundle path or https URL, or an array; later names replace earlier ones. In `/mcp` the server shows as `plugin:<plugin>:<server>`. Its tools are named `mcp__plugin_<plugin>_<server>__<tool>`. Use that full name in permission rules and hook matchers: a matcher on the server name alone never fires. `${CLAUDE_PLUGIN_ROOT}` is substituted in `command`, `args` and `env`. On `/reload-plugins`, unchanged servers keep their connection. `claude plugin validate` checks MCP entries from v2.1.281. A local stdio server does not run on claude.ai; use an https URL there. ([components](https://code.claude.com/docs/en/plugins/components.md), [manifest](https://code.claude.com/docs/en/plugins/manifest-reference.md))

**LSP server** (a language server: it gives Claude code intelligence for a language). Declare it in `.lsp.json` at the plugin root. The file maps the server name straight to its config, with no wrapper. Required per server: `command` (a binary name; no spaces unless it starts with `/`) and `extensionToLanguage` (at least one extension starting with `.`). Optional: `args`, `transport` (`stdio` is the default; `socket` is accepted but runs over stdio), `env`, `initializationOptions`, `settings`, `workspaceFolder`, `startupTimeout`, `shutdownTimeout`, `requestTimeout` (default 60000 ms, v2.1.288+), `restartOnCrash` (default true), `maxRestarts`, `diagnostics` (default true). An unknown key is an error. Three failure modes ([components](https://code.claude.com/docs/en/plugins/components.md), [manifest](https://code.claude.com/docs/en/plugins/manifest-reference.md)):

- The plugin does not install the language server binary. A missing binary logs `LSP server <name> failed to start` under `claude --debug`.
- `claude plugin validate` does not read `.lsp.json`. An invalid entry skips the whole file, with `Invalid LSP server config for ".lsp.json"` in the Errors tab.
- Two servers claiming one extension give the warning `LSP server "<name>" is not used for <ext> files`.

Server stdout must carry only protocol messages (headers up to 64 KiB, body up to 32 MiB). Log to stderr.

A small `.lsp.json` shape. Learning prototype. Illustration built by the content team from the field list above, with placeholder values (`my-lang-server`, `.xyz`). The brief did not include the components page's own `gopls` example, so it is not copied here. Compare with that page. The value format for `extensionToLanguage` is not stated in the brief (not verified).

```json
{
  "my-lang-server": {
    "command": "my-lang-server",
    "args": ["--stdio"],
    "extensionToLanguage": { ".xyz": "xyz" }
  }
}
```

Not run by the content team — you will run and verify it in the lab.

The file maps the server name straight to its config (no wrapper). `command` and `extensionToLanguage` are the two required keys. Install the binary yourself. `claude plugin validate` will not check this file. ([components](https://code.claude.com/docs/en/plugins/components.md))

**`bin/`.** Files in `bin/` at the plugin root are on the PATH of the Bash tool's shell while the plugin is enabled. Claude, or a skill's instructions, can run them as bare commands. `chmod +x` is required. Plugin `bin/` directories come after your own PATH entries, so a plugin cannot shadow `git` or `ls`. claude.ai and Cowork do not install a plugin with a top-level `bin/`. Claude.ai org sync rejects it with an error starting `Plugin contains a top-level bin/ directory`. Use `scripts/` and `${CLAUDE_PLUGIN_ROOT}/scripts/<name>` there. ([components](https://code.claude.com/docs/en/plugins/components.md), [host-marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md))

**`userConfig`** (options the installer fills in). Each option is a strict object: an unknown key is an error and the plugin does not load. Option keys use letters, digits and underscores, with no leading digit. Fields: `type` (required: `string`, `number`, `boolean`, `directory`, `file`), `title` (required), `description` (required), `required`, `default`, `options` (string only; needs v2.1.271+, and declaring it blocks older versions from loading the plugin), `multiple`, `sensitive`, `min`, `max`. ([manifest](https://code.claude.com/docs/en/plugins/manifest-reference.md))

- Non-sensitive values are saved under `pluginConfigs` in the user's `settings.json`. With `sensitive: true`, values go to the platform credential store and the dialog masks the input.
- Read a value with `${user_config.KEY}` (in MCP and LSP config, exec-form hook `args`, and skill and agent content; a sensitive value in skill or agent content becomes a placeholder) or with the environment variable `CLAUDE_PLUGIN_OPTION_<KEY>` (uppercased; exported to hook processes).
- Shell-form hook commands, monitor commands and MCP `headersHelper` reject `${user_config.*}`.
- The dialog opens in `/plugin` on install or enable, or with `/plugin configure <plugin>@<marketplace>`. `claude plugin install` never prompts. Use `--config KEY=VALUE` (repeatable) or `claude plugin configure <name@marketplace> --values-stdin < values.json` (v2.1.285+; prints `Configuration saved. Restart Claude Code to apply it.`).

([manifest](https://code.claude.com/docs/en/plugins/manifest-reference.md), [components](https://code.claude.com/docs/en/plugins/components.md), [cli-reference](https://code.claude.com/docs/en/plugins/cli-reference.md))

**Hook scripts that need dependencies.** Claude Code installs Node.js dependencies automatically when it caches a marketplace plugin, but only if the plugin root has both `package.json` and a supported lockfile (`bun.lock`, `npm-shrinkwrap.json` or `package-lock.json`; `yarn.lock`, `pnpm-lock.yaml` and `bun.lockb` are skipped). It uses registry packages only, with `--ignore-scripts` and a 60-second timeout, and it cannot be turned off. It does not run for a plugin loaded in place from a local-path marketplace. Otherwise, install into `${CLAUDE_PLUGIN_DATA}` from a `SessionStart` hook. ([loading](https://code.claude.com/docs/en/plugins/loading.md), [components](https://code.claude.com/docs/en/plugins/components.md))

### 3.12 Managed settings (added 2026-11, deepening)

**Managed settings** are settings that an administrator delivers and that users cannot override. They matter for team rollout in section 6. Delivery routes: server-managed settings (claude.ai admin console, Owner role), MDM (a plist on macOS, a registry value on Windows), or a `managed-settings.json` file (plus a `managed-settings.d/` drop-in directory). By default only the first source that delivers a key applies (server, then MDM, then file). `managedSourcesBehavior: "merge"` applies all of them. ([org](https://code.claude.com/docs/en/plugins/org.md))

---

## 4. Architecture and execution flow

```mermaid
flowchart LR
    A[".claude/ kit\nskills, commands,\nagents, hooks"] -->|copy + move hooks| B["devkit/ plugin\n.claude-plugin/plugin.json\nskills/ commands/ agents/\nhooks/hooks.json scripts/"]
    B -->|validate| C{pass?}
    C -->|--plugin-dir test| D[one-session test]
    C -->|copy into| E["devkit-marketplace/\n.claude-plugin/marketplace.json"]
    E -->|"marketplace add ./ (local path) + install"| F[("files read in place from\ndevkit-marketplace/plugins/devkit\n(no cache step)")]
    F --> G[fresh repo session\n/devkit:... works]
    E -.->|"hosted (git, remote) marketplace only"| H[("copied into\n~/.claude/plugins/cache/...")]
    H -.-> G
```

With a marketplace added from a local directory and a relative-path source, Claude Code reads the plugin's files directly from `devkit-marketplace/plugins/`. Only hosted (git, remote) marketplaces copy the plugin into `~/.claude/plugins/cache/`. ([marketplaces](https://code.claude.com/docs/en/plugin-marketplaces), [manifest](https://code.claude.com/docs/en/plugins/manifest-reference.md))

Walk-through (from the docs' conversion steps):

1. **Create the plugin folder** with `.claude-plugin/plugin.json`. ([create](https://code.claude.com/docs/en/plugins/create.md))
2. **Copy components** from `.claude/` into the plugin root: `commands`, `agents`, `skills`. ([create](https://code.claude.com/docs/en/plugins/create.md))
3. **Move hooks.** Copy the `hooks` object from `.claude/settings.json` into `hooks/hooks.json`. "The format is the same", but the file needs a top-level `"hooks"` key. A file with only the event map fails to load. ([create](https://code.claude.com/docs/en/plugins/create.md), [manifest](https://code.claude.com/docs/en/plugins/manifest-reference.md))
4. **Rewrite script paths** in hook commands to `${CLAUDE_PLUGIN_ROOT}/scripts/...`. (Team advice: old paths like `$CLAUDE_PROJECT_DIR/.claude/hooks/...` are wrong after packaging.)
5. **Validate:** `claude plugin validate ./devkit`. It checks the manifest and the frontmatter of every skill, agent and command. `--strict` also fails on warnings. ([create](https://code.claude.com/docs/en/plugins/create.md))
6. **Try without installing:** `claude --plugin-dir ./devkit` loads it for that session only. After edits run `/reload-plugins`. ([create](https://code.claude.com/docs/en/plugins/create.md))
7. **Put it in a local marketplace**, add the marketplace, then install by `plugin@marketplace`. ([marketplaces](https://code.claude.com/docs/en/plugin-marketplaces))
8. **Delete the originals.** Skills and agents do not collide (they have a prefix). Hooks do: a hook in both settings and `hooks/hooks.json` "runs twice each time its event fires". Remove the originals and the settings `hooks` object once the plugin works. ([create](https://code.claude.com/docs/en/plugins/create.md))

Agent files lose some power inside a plugin. Supported frontmatter includes `name`, `description`, `model`, `tools`, `disallowedTools`, `skills`, `maxTurns`. These are **ignored**: `permissionMode`, `hooks`, `mcpServers`, `initialPrompt`. If your 4.3 subagent used them, move that logic into plugin hooks or MCP config. ([components](https://code.claude.com/docs/en/plugins/components.md))

A `CLAUDE.md` at the plugin root is not loaded as context. Put instructions in a skill. ([components](https://code.claude.com/docs/en/plugins/components.md))

### 4.1 Inside the loader: cache, records and conflicts (added 2026-11, deepening)

What Claude Code keeps on disk under `~/.claude/plugins/` (or the folder in `CLAUDE_CODE_PLUGIN_CACHE_DIR`). ([loading](https://code.claude.com/docs/en/plugins/loading.md))

| Path | Holds |
|---|---|
| `known_marketplaces.json` | source, installLocation, lastUpdated, autoUpdate (one per user) |
| `installed_plugins.json` | scope, installPath, version |
| `cache/<marketplace>/<plugin>/<version>/` | copies of installed plugins |
| `data/<plugin-id>/` | `${CLAUDE_PLUGIN_DATA}` |
| `marketplaces/<name>/` | marketplace checkouts |

1. **Load in place or copy.** Relative-path plugins from a local-path marketplace, and `--plugin-dir` plugins, load in place. Every other marketplace plugin is copied to the cache.
2. **Old versions.** After an update the old version folder gets an `.orphaned_at` marker and is removed after 14 days.
3. **Plugin ids** end in `@<marketplace>`, `@inline` (`--plugin-dir`), `@skills-dir` or `@synced`.
4. **Project folders.** Claude Code does not scan a project's `.claude/plugins/` directory. Share through `enabledPlugins` in `.claude/settings.json`, or a plugin folder under `.claude/skills/`. ([loading](https://code.claude.com/docs/en/plugins/loading.md), [host-marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md))

**Name conflicts.** When two plugins share a name, the winner is, highest first ([loading](https://code.claude.com/docs/en/plugins/loading.md)):

1. the managed-settings `enabledPlugins` id;
2. an enabled `--plugin-dir`, `--plugin-url` or `CLAUDE_CODE_PLUGIN_DIRS` plugin. It silently replaces a same-named installed plugin. Only the `--debug` log records `Plugin "<name>" from --plugin-dir overrides installed version`;
3. an installed marketplace plugin;
4. a skills-directory plugin;
5. a synced claude.ai plugin.

Two plugins with the same manifest name: only one registers its `hooks/hooks.json` hooks.

**Enabled-state precedence.** `enabledPlugins` can come from six sources, lowest to highest: `--add-dir`, `user` (`~/.claude/settings.json`), `project` (`.claude/settings.json`), `local` (`.claude/settings.local.json`), `flag` (`--settings`), `managed`. They merge key by key. To opt out of a project-enabled plugin on your machine, set it `false` in `.claude/settings.local.json`. A higher source overriding you shows `Disabled in ~/.claude/settings.json but still loads`. ([loading](https://code.claude.com/docs/en/plugins/loading.md))

**Trust limits on repository plugins.** A project-scope plugin loads only after the workspace trust check. MCP servers it declares go through the same per-server approval as a project `.mcp.json`. Servers declared as an MCP bundle, or from a file outside the plugin directory, are skipped. Background monitors do not load. None of this applies to a plugin under your own `~/.claude/skills/`. ([loading](https://code.claude.com/docs/en/plugins/loading.md))

---

## 5. Small working example

We package a starter kit called `devkit`. It has one skill, one command, two subagents and three hooks. (Team advice: this mirrors the Lab 4 kit. Replace these files with your own 4.1-4.4 files if you have them.)

Layout:

```text
devkit/
  .claude-plugin/plugin.json
  skills/review-notes/SKILL.md
  commands/summarize.md
  agents/reviewer.md
  agents/explorer.md
  hooks/hooks.json
  scripts/block-rm-rf.sh
  scripts/log-tool.sh
  scripts/note-edit.sh
```

### 5.1 Manifest

```json
{
  "name": "devkit",
  "description": "Lab 4 starter kit: skill, command, subagents, hooks",
  "version": "1.0.0",
  "author": { "name": "Your Name" }
}
```

Learning prototype. Adapted from the docs' `my-first-plugin` manifest (name, description changed). Source: [create](https://code.claude.com/docs/en/plugins/create.md)

Not run by the content team — you will run and verify it in the lab.

`name` is `devkit`, so the skill runs as `/devkit:review-notes` and the command as `/devkit:summarize`.

### 5.2 Skill, command and agents (fallback files)

`skills/review-notes/SKILL.md`:

```markdown
---
name: review-notes
description: Review a notes file for unclear sentences
disable-model-invocation: true
---

Read the file the user names. List any unclear sentences and suggest a rewrite for each.
```

`commands/summarize.md`:

```markdown
---
description: Summarize a file in three bullets
argument-hint: [filename]
---

Summarize $ARGUMENTS in exactly three bullet points.
```

`agents/reviewer.md`:

```markdown
---
name: reviewer
description: Reviews code for bugs. Use after edits.
tools: Read, Grep, Glob
---

You review code. Report bugs only. Never edit files.
```

`agents/explorer.md` is the same shape with `name: explorer`, `description: Finds where things are defined` and `tools: Read, Grep, Glob`.

Learning prototype. The skill's frontmatter is adapted from the docs' `hello` skill. The command, agents and their text are written by the content team in the shape taught in 4.1-4.3, not copied from the docs. The command's `$ARGUMENTS` placeholder comes from 4.2; confirm it there. Sources: [create](https://code.claude.com/docs/en/plugins/create.md), [components](https://code.claude.com/docs/en/plugins/components.md)

Not run by the content team — you will run and verify it in the lab.

### 5.3 Hooks

`hooks/hooks.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/block-rm-rf.sh\"" }
        ]
      },
      {
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/log-tool.sh\"" }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/note-edit.sh\"" }
        ]
      }
    ]
  }
}
```

Learning prototype. Shape from the docs' hooks file; the script path form is from the components page. Sources: [create](https://code.claude.com/docs/en/plugins/create.md), [components](https://code.claude.com/docs/en/plugins/components.md)

Not run by the content team — you will run and verify it in the lab.

`scripts/block-rm-rf.sh` (then `chmod +x scripts/*.sh`):

```bash
#!/usr/bin/env bash
cmd=$(jq -r '.tool_input.command')
if echo "$cmd" | grep -q 'rm -rf'; then
  echo "Blocked by devkit: rm -rf is not allowed" >&2
  exit 2
fi
exit 0
```

`scripts/log-tool.sh`:

```bash
#!/usr/bin/env bash
jq -r '.tool_name' >> "${TMPDIR:-/tmp}/devkit-tools.log"
exit 0
```

`scripts/note-edit.sh`:

```bash
#!/usr/bin/env bash
f=$(jq -r '.tool_input.file_path')
echo "edited: $f" >> "${TMPDIR:-/tmp}/devkit-tools.log"
exit 0
```

Learning prototype. Written by the content team using the jq pattern from the docs' hooks file (`jq -r '.tool_input.file_path'`) and the exit-code rule from 4.4 (exit `2` blocks; other non-zero codes do not). The log location is a content-team choice. Source: [create](https://code.claude.com/docs/en/plugins/create.md)

Not run by the content team — you will run and verify it in the lab.

What each part does:

- The two `PreToolUse` groups run before a tool call. The first has `matcher: "Bash"` so it only sees shell commands. The second has no matcher, so it sees every tool.
- `exit 2` is the block. Stderr is the reason shown. ([4.4 lesson](../4.4-hooks/lesson.md))
- Every script path starts with `${CLAUDE_PLUGIN_ROOT}`. In the local loop the plugin is read in place, so the fresh-repo test does not prove the paths survive a cache copy: an absolute path outside the plugin would also pass. The variable is what keeps the paths working once the plugin is hosted and copied into the cache. ([troubleshooting](https://code.claude.com/docs/en/plugins/troubleshooting.md), [manifest](https://code.claude.com/docs/en/plugins/manifest-reference.md))

### 5.4 Validate, test, package, install

```bash
claude plugin validate ./devkit
claude --plugin-dir ./devkit        # try for one session; type /devkit:summarize

mkdir -p devkit-marketplace/.claude-plugin devkit-marketplace/plugins
cp -r devkit devkit-marketplace/plugins/
claude plugin validate ./devkit-marketplace
claude plugin marketplace add ./devkit-marketplace

mkdir fresh-repo && cd fresh-repo && git init
claude plugin install devkit@devkit-marketplace --scope local
claude plugin list
claude plugin details devkit
```

`devkit-marketplace/.claude-plugin/marketplace.json`:

```json
{
  "name": "devkit-marketplace",
  "owner": { "name": "Your Name" },
  "plugins": [
    {
      "name": "devkit",
      "source": "./plugins/devkit",
      "description": "Lab 4 starter kit"
    }
  ]
}
```

Learning prototype. Commands and file adapted from the docs' local install loop (names changed; `--scope local`, `git init` and `plugin details` added from the install page). Sources: [marketplaces](https://code.claude.com/docs/en/plugin-marketplaces), [install](https://code.claude.com/docs/en/plugins/install.md)

Not run by the content team — you will run and verify it in the lab.

What to notice:

- `marketplace add` should print `✔ Added marketplace: ...` and `install` should print `✔ Installed plugin: devkit@devkit-marketplace (scope: ...)`. ([marketplaces](https://code.claude.com/docs/en/plugin-marketplaces))
- The install id is the entry `name`, then `@`, then the marketplace `name`. The entry `name` must equal the manifest `name`. ([marketplaces](https://code.claude.com/docs/en/plugin-marketplaces))
- `source` is written from the marketplace root, the folder holding `.claude-plugin/`. ([marketplaces](https://code.claude.com/docs/en/plugin-marketplaces))
- `--scope local` keeps the install to this repo and you. Without a flag the shell install goes to user scope. ([install](https://code.claude.com/docs/en/plugins/install.md))
- `claude plugin details devkit` prints a component inventory. Read it as your review step. ([security](https://code.claude.com/docs/en/plugins/security.md))

### 5.5 Prove it works: before and after

Team advice, not from the docs:

1. **Before.** In another repo with no plugin, start Claude Code and type `/`. `devkit:summarize` is not listed.
2. **After.** In `fresh-repo`, start a session and type `/`. Skills appear as `/<plugin>:<skill>`. ([install](https://code.claude.com/docs/en/plugins/install.md)) Also open `/plugin` and check the **Installed** tab.
3. **Hook.** Ask Claude to run `rm -rf build`. The block message should appear. Then read `${TMPDIR:-/tmp}/devkit-tools.log` for tool names and `edited:` lines.
4. **Clean up** (below).

Clean up so a test marketplace does not stay in your settings:

```bash
claude plugin uninstall devkit@devkit-marketplace
claude plugin marketplace remove devkit-marketplace
```

Learning prototype. Commands from the install and marketplace pages. Sources: [install](https://code.claude.com/docs/en/plugins/install.md), [marketplaces](https://code.claude.com/docs/en/plugin-marketplaces)

Not run by the content team — you will run and verify it in the lab.

### 5.6 Source objects in a marketplace entry (added 2026-11, deepening)

Two entries from the marketplace reference. Each goes in the `plugins` array. Replace `your-org` values with your own; do not publish anything.

```json
{
  "name": "formatter",
  "source": {
    "source": "github",
    "repo": "your-org/formatter",
    "ref": "v2.0.0",
    "sha": "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0"
  }
}
```

```json
{
  "name": "formatter",
  "source": {
    "source": "git-subdir",
    "url": "https://github.com/your-org/monorepo.git",
    "path": "tools/formatter"
  }
}
```

Learning prototype. Copied from the marketplace reference (placeholder names and SHA are the docs' own). Source: [marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md)

Not run by the content team — you will run and verify it in the lab.

- First entry: Claude Code checks out `sha`. `ref` is the human label. Even if the `v2.0.0` tag is later deleted, install still works on most hosts while the commit is reachable.
- Second entry: only `tools/formatter` is fetched (a partial clone), not the whole monorepo.
- The `archive` form is the same shape with `url` and `sha256`. The `npm` form uses `package`, `version` and `registry`.
- Failure to expect: a non-matching `sha256` is refused. A local-only test cannot exercise these, so read them as reference and test with a repo you own and approve.

### 5.7 A plugin that bundles an MCP server, options and a `bin/` tool (added 2026-11, deepening)

`.mcp.json` at the plugin root:

```json
{
  "mcpServers": {
    "db": {
      "command": "node",
      "args": ["${CLAUDE_PLUGIN_ROOT}/server.js"]
    }
  }
}
```

`userConfig` fragment of `.claude-plugin/plugin.json`:

```json
{
  "name": "my-plugin",
  "userConfig": {
    "api_url": {
      "type": "string",
      "title": "API URL",
      "description": "Base URL of your team's API"
    },
    "api_token": {
      "type": "string",
      "title": "API token",
      "description": "Token for your team's API",
      "sensitive": true
    }
  }
}
```

`bin/hello-plugin` (then `chmod +x bin/hello-plugin`):

```bash
#!/bin/bash
echo "hello from my-plugin"
```

Learning prototype. Copied from the components page. Source: [components](https://code.claude.com/docs/en/plugins/components.md)

Not run by the content team — you will run and verify it in the lab.

- The server's tools appear as `mcp__plugin_my-plugin_db__<tool>`. Write permission rules with that full name.
- `${CLAUDE_PLUGIN_ROOT}` keeps the path to `server.js` valid after the plugin is copied to the cache.
- `api_token` is `sensitive`, so it goes to the credential store, not `settings.json`.
- To set a value from a script: `claude plugin install my-plugin@<marketplace> --config api_url=https://example.com` (the URL is a placeholder). Plain `install` never prompts. ([cli-reference](https://code.claude.com/docs/en/plugins/cli-reference.md))
- Once enabled, Claude can run `hello-plugin` as a bare command through the Bash tool.
- Not verified here: whether `server.js` needs Node dependencies. See 3.11 for the lockfile rule.

### 5.8 Team rollout: committed settings (added 2026-11, deepening)

The docs show this for managed settings. The same two keys go in a repo's `.claude/settings.json`. ([org](https://code.claude.com/docs/en/plugins/org.md)) The `autoUpdate` line is shown on the org page only on a managed entry. Whether `autoUpdate` is honoured in project settings is not stated there (not verified), so leave it out of a repo-level file.

```json
{
  "extraKnownMarketplaces": {
    "your-marketplace": {
      "source": { "source": "github", "repo": "your-org/your-marketplace" },
      "autoUpdate": true
    }
  },
  "enabledPlugins": {
    "code-formatter@your-marketplace": true,
    "deploy-helper@your-marketplace": true
  }
}
```

Learning prototype. Copied from the org page. The note that the same keys work in a repo's `.claude/settings.json` is from that page. Source: [org](https://code.claude.com/docs/en/plugins/org.md)

Not run by the content team — you will run and verify it in the lab.

Do **not** write this file in your fresh repo, the folder you open with `claude`. The snippet has a `github` source, and Claude Code registers a marketplace named in `extraKnownMarketplaces` once a folder is trusted, so it would try to clone a remote repo. This topic installs only from your own local files. Write the file in a separate fixture folder (for example `team-repo/.claude/settings.json`) that you never open with `claude`, and drop the `autoUpdate` line. Do **not** commit or push it without your own approval. There are three separate facts, and "works on my machine" bugs hide between them ([org](https://code.claude.com/docs/en/plugins/org.md), [loading](https://code.claude.com/docs/en/plugins/loading.md)):

1. **Marketplace registered.** `extraKnownMarketplaces` applies only in a folder the contributor has trusted. In an untrusted folder it is ignored without a message.
2. **Plugin enabled.** `enabledPlugins` says "on". It alone installs nothing.
3. **Plugin installed.** Each contributor runs `claude plugin install <name>@<marketplace> --scope project`. Until then the `/plugin` Errors tab shows a line ending `isn't installed here`.

Contributors need no install if a local `directory` or `file` marketplace lists the plugin by relative path. ([loading](https://code.claude.com/docs/en/plugins/loading.md))

Shortcut for step 1: `claude plugin marketplace add your-org/your-marketplace --scope project`, run once from the shell in the repo, writes the registration into `.claude/settings.json`. ([host-marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md))

### 5.9 Renaming a plugin safely (added 2026-11, deepening)

```json
{
  "name": "your-marketplace",
  "owner": { "name": "Your Org" },
  "plugins": [
    { "name": "code-formatter", "source": "./plugins/code-formatter" }
  ],
  "renames": {
    "formatter": "code-formatter",
    "legacy-linter": null
  }
}
```

Learning prototype. Copied from the host-marketplace page. Source: [host-marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md)

Not run by the content team — you will run and verify it in the lab.

`formatter` was renamed to `code-formatter`. `legacy-linter` was removed (`null`). Claude Code rewrites the old keys in user, project and local settings. Managed settings cannot be rewritten, so the notice recurs there. Treat `renames` as append-only: `claude plugin validate .` rejects a chain with `renames.<name>: chain does not resolve`. Without `renames`, users see `Plugin "<name>" not found in marketplace`. ([host-marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md))

### 5.10 Checks in CI (added 2026-11, deepening)

```bash
# free and fast: run on every change
claude plugin validate ./my-plugin --strict

# costs real tokens: release branches or nightly only
claude plugin eval . \
  --trust-plugin \
  --json results.json \
  --threshold 0.8 \
  --model claude-sonnet-5 \
  --judge-model claude-haiku-4-5 \
  --no-publish \
  --max-cost-usd 20
```

Learning prototype. Copied from the CLI reference and the evals page. The model IDs are the page's example; check current IDs before use. Sources: [cli-reference](https://code.claude.com/docs/en/plugins/cli-reference.md), [plugin-evals](https://code.claude.com/docs/en/plugin-evals.md)

Not run by the content team — you will run and verify it in the lab.

What these do ([cli-reference](https://code.claude.com/docs/en/plugins/cli-reference.md), [plugin-evals](https://code.claude.com/docs/en/plugin-evals.md)):

- `validate` exit codes: `0` passed, `1` failed (an error, or a warning under `--strict`), `2` validator error (`Unexpected error during validation: <reason>`). `--json` (v2.1.259+) prints one object with `success`, `strict`, `target`, `manifest`, `contents`, `provides`, `advice`, `hosts`.
- `validate` on a marketplace does not open the skill, agent or command files of plugins in other directories. Validate each plugin directory too. It does not check a root `SKILL.md`. An `Advice` block (v2.1.295+) means the README lacks a marketplace install line; it never changes the exit code.
- `eval` (v2.1.269+) runs behaviour tests. A case is `evals/<case>/prompt.md` (frontmatter such as `max_turns`, `timeout_seconds`, `allowed_tools`; the body is the prompt) plus `graders/*.md` (frontmatter `type`). The six grader types are `regex`, `tool_used`, `tool_order`, `file_exists` (free, computed from the transcript and files) and `llm`, `baseline` (judge-model calls that add cost). There are no custom-code graders.
- Each case runs 3 times per arm by default, in a fresh isolated `claude -p` session with only the plugin loaded. Scores are `WITH`, `W/OUT` (a no-plugin baseline) and `Δ`. A case passes if its with-arm score meets `--threshold` (default 1.0).
- `claude plugin eval init` interviews you and writes cases. `claude plugin eval init --bare <name>` writes a blank template; use it in CI.
- Exit codes: 0 pass; 1 failing case, load error, untrusted dir, API error or bad option; 2 partial (cost ceiling hit or credential rejected; `results.json` has `partial: true`); 130 interrupted; 143 terminated.
- Pin `--model` and `--judge-model` in CI. `--trust-plugin` skips the trust prompt (without it a non-TTY run is refused with exit 1). `--max-cost-usd` caps the list-price estimated spend. Granting `Bash` requires an OS sandbox (WSL2 on Windows; `bubblewrap` and `socat` on Linux). Needs Git 2.31 or later if git is installed, and the same authentication as normal sessions.
- Results go to `evals/results/<timestamp>/` (`aggregate-result.json`, `report.html`). Add `results/` to `.gitignore`. A passing suite says nothing about whether the plugin is safe.
- Not covered: the grader-options table, `weight`/`arm` details and the evals troubleshooting section were not read by the content team. No official ready-made CI workflow file was found.

### 5.11 Loading a plugin from the Agent SDK (added 2026-11, deepening)

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, SystemMessage


async def main():
    async for message in query(
        prompt="Hello",
        options=ClaudeAgentOptions(
            plugins=[{"type": "local", "path": "./my-plugin"}]
        ),
    ):
        if isinstance(message, SystemMessage) and message.subtype == "init":
            print("Plugins:", message.data.get("plugins"))
            print("Skills:", message.data.get("skills"))
            print("Commands:", message.data.get("slash_commands"))


asyncio.run(main())
```

Learning prototype. Copied from the Agent SDK plugins page (comment lines removed). Source: [agent-sdk/plugins](https://code.claude.com/docs/en/agent-sdk/plugins.md)

Not run by the content team — you will run and verify it in the lab.

- `"local"` is the only accepted `type`. The path is the plugin root. Relative paths resolve against the `cwd` option. `~` is not expanded.
- A nonexistent path is skipped silently and the session continues. So check the `init` message: `plugins`, `skills` (for example `my-plugin:greet`), `slash_commands`. Failures appear in `plugin_errors`.
- Invoke a skill by sending `/plugin-name:skill-name` as the prompt.
- For a marketplace plugin, download or install it first and pass its local path (CLI installs live under `~/.claude/plugins/`).
- TypeScript's `Query.reloadPlugins()` applies edits, and `addPlugins` (absolute paths, TypeScript SDK v0.3.301+) adds folders mid-session. Python has no equivalent: send `/reload-plugins` as a prompt. Managed `disableSideloadFlags` also rejects the SDK `plugins` option.
- The SDK is taught in module 6. This is a pointer only. Exact `reloadPlugins`/`addPlugins` details were not read from the TypeScript reference.

([agent-sdk/plugins](https://code.claude.com/docs/en/agent-sdk/plugins.md), [org](https://code.claude.com/docs/en/plugins/org.md))

---

## 6. Real-world use

A team keeps one repo of shared Claude Code tooling: review skills, a deploy command, reviewer subagents and safety hooks. Each project installs the plugin instead of copying files. Releases are versioned. ([overview](https://code.claude.com/docs/en/plugins), [publish](https://code.claude.com/docs/en/plugins/publish.md))

Ways to share, from smallest to largest ([publish](https://code.claude.com/docs/en/plugins/publish.md)):

- Send the directory or a `.zip`. The recipient runs `claude --plugin-dir ./deploy-helper`.
- Add `.claude-plugin/marketplace.json` to a repo so people install by name and update by command.
- Submit to a public directory. That needs a paid claude.ai plan. **Out of scope here. Reading only. You approve any publishing step yourself.**

Project scope: the install entry goes in committed `.claude/settings.json`, but each collaborator still runs `claude plugin install <name>@<marketplace> --scope project`. ([install](https://code.claude.com/docs/en/plugins/install.md))

Release habits from the pre-release checklist: choose a permanent kebab-case name, decide a version policy, run `claude plugin validate --strict`, test from a local marketplace, fill in `description`, `author`, `homepage`, `repository` and add a `README.md`. ([publish](https://code.claude.com/docs/en/plugins/publish.md))

Non-interactive use: `claude -p` does not run `/plugin`, but already-installed plugins load. Install from the shell first. ([install](https://code.claude.com/docs/en/plugins/install.md))

### 6.1 Rolling out to a team or organisation (added 2026-11, deepening)

Managed settings register a marketplace and force-install plugins with two keys: `extraKnownMarketplaces` (keyed by the marketplace's own `name`, each with a `source` object and optional `autoUpdate`) and `enabledPlugins` (`"plugin-name@marketplace-name": true`). They take effect at the start of the user's next session. `true` force-enables. `false` blocks the plugin at every scope and hides it. The snippet is in 5.8. ([org](https://code.claude.com/docs/en/plugins/org.md))

Policy keys an administrator can add ([org](https://code.claude.com/docs/en/plugins/org.md), [marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md)):

- `strictKnownMarketplaces`: an allowlist of marketplace sources. `[]` blocks all, including the official marketplace. Alias `allowedMarketplaces`. Entries match the source exactly (repo, ref, path). `hostPattern` and `pathPattern` are regexes. A wildcard such as `{"source":"github","repo":"your-org/*"}` needs v2.1.223+. An allowlist without `{ "source": "skills-dir" }` stops skills-directory plugins loading.
- `blockedMarketplaces`: a blocklist, checked first. The error contains `is blocked by enterprise policy`.
- `disableSideloadFlags`: rejects `--plugin-dir`, `--plugin-url`, `--agents`, the SDK `plugins` option and `CLAUDE_CODE_PLUGIN_DIRS`.
- Also named: `strictPluginOnlyCustomization`, `pluginTrustMessage` (text added to the install trust warning), `disableCommandPluginSources`, `pluginSuggestionMarketplaces`, `syncClaudeAiPlugins`.

**Containers and CI** ([org](https://code.claude.com/docs/en/plugins/org.md)):

- In `-p` or CI runs, plugins install in the background, so one can be missing on turn 1. Set `CLAUDE_CODE_SYNC_PLUGIN_INSTALL=1` to wait.
- For images that cannot clone at runtime, build a seed: run `CLAUDE_CODE_PLUGIN_CACHE_DIR=/opt/claude-seed claude plugin marketplace add ...` and the same prefix on `claude plugin install ...`. At runtime set `CLAUDE_CODE_PLUGIN_SEED_DIR=/opt/claude-seed` (several seeds separated by `:` on Unix). The seed is read-only, `autoUpdate` is forced off, and seed plugins still need `enabledPlugins`.
- For private repos on GitHub Actions, export a token as `GH_TOKEN`, then run `gh auth setup-git`. The default workflow token only reaches its own repo.
- Verify with `claude -p --output-format stream-json --verbose`. The `init` event lists `plugins`.

### 6.2 Hosting and maintaining a marketplace (added 2026-11, deepening)

Commands users run ([host-marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md)):

- GitHub: `/plugin marketplace add your-org/your-marketplace`. Other git hosts need the full URL (`owner/repo` always means github.com). A hosted file `https://.../marketplace.json` or a shared directory path also works.
- Append `#<ref>` to pin a branch or tag of the catalog: `your-org/your-marketplace#stable`.
- Install: `/plugin install code-formatter@your-marketplace`.

**Private marketplaces.** Claude Code runs `git` on the user's machine with prompts off and relies on credentials that already exist. It has no git token of its own, and `marketplace.json` has no field for one. ([host-marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md))

- GitHub `owner/repo` probes `ssh -T git@github.com` and clones over SSH, else HTTPS. `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1` skips the probe.
- SSH keys must work without a passphrase prompt (for example with `ssh-agent`), and the host must be in `known_hosts`.
- HTTPS uses the git credential helper but cannot prompt and ignores `GIT_ASKPASS`. On GitHub run `gh auth login` then `gh auth setup-git`. A bare `GITHUB_TOKEN` in the environment does not authenticate the background check unless a credential helper (such as `gh`) reads it.

**Auto-update.** It is off for third-party marketplaces by default, and `marketplace.json` has no field to turn it on. ([host-marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md), [loading](https://code.claude.com/docs/en/plugins/loading.md), [org](https://code.claude.com/docs/en/plugins/org.md))

- A user toggles it under **Marketplaces** in `/plugin`. An admin sets `"autoUpdate": true` on the managed `extraKnownMarketplaces` entry. The user toggle is then refused with `Auto-update for '<name>' is set by...`.
- It runs in the background after the first message plus a random delay up to ten minutes. It is on by default for official marketplaces such as `claude-plugins-official`.
- `DISABLE_UPDATES=1`, `DISABLE_AUTOUPDATER=1` or `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` turn the pass off, unless `FORCE_AUTOUPDATE_PLUGINS=1`.
- Without it, run `/plugin marketplace update <name>` or `claude plugin update <plugin>@<name>`. After an update run `/reload-plugins`; monitors need a restart.
- Auto-update skips plugins whose entry declares a `headersHelper`. A private repo whose background check cannot authenticate is re-cloned. `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE=1` keeps the old checkout instead.

**Removing entries.** `"forceRemoveDeletedPlugins": true` makes Claude Code uninstall plugins removed from the catalog at session start (user, project and local scopes; managed-only installs stay). There is no deprecation state and no per-audience entries, so host separate marketplaces for separate audiences. A plugin's `name` is its identifier (used in `enabledPlugins`, `pluginConfigs` and `/plugin install`). Change the label with `displayName` instead of renaming. If you must rename, use `renames` (5.9). ([host-marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md))

**Release channels.** Host two marketplaces with different `name` values whose entries point at different `ref` values of the same plugin. Give the refs different versions, or omit `version`. Symlinks inside a plugin folder are preserved if they resolve inside the plugin, dereferenced if they resolve elsewhere in the same marketplace, and skipped if outside the marketplace. Keep plugin files out of Git LFS: the clone never downloads LFS content, so files arrive as pointer files. ([host-marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md))

### 6.3 Relevance suggestions (added 2026-11, deepening)

A marketplace operator can add a `relevance` object to an entry, so Claude Code suggests the plugin when it fits. Fields: `topic` (optional, max 64 characters; fills "Working with *topic*?") and `signals`. ([relevance](https://code.claude.com/docs/en/plugins/relevance.md))

| Signal | Matches | Limit |
|---|---|---|
| `cwd` | globs on the working directory; the only signal that can match at session start | 10 x 256 characters |
| `cli` | exact command names (first token after env assignments and `sudo`, so `cd infra && terraform plan` records `cd`) | 10 x 64 |
| `hosts` | bare lowercase hostnames from http(s) URLs in Bash commands | 20 x 128 |
| `filesRead` | globs on paths Claude read (also files written or edited, and auto-loaded `CLAUDE.md`) | 10 x 256 |
| `manifestDeps` | objects `{ "file": regex, "pattern": regex }`; manifests over 512 KB skipped | 10 entries |

A small `relevance` entry. Learning prototype. Illustration built by the content team from the field list above (`topic`, `cwd`, `cli`), with placeholder values. The brief did not include the relevance page's own example entries, so check that page for exact shapes. ([relevance](https://code.claude.com/docs/en/plugins/relevance.md))

```json
{
  "name": "my-first-plugin",
  "source": "./plugins/my-first-plugin",
  "relevance": {
    "topic": "Terraform",
    "signals": {
      "cwd": ["**/infra"],
      "cli": ["terraform"]
    }
  }
}
```

Not run by the content team — you will run and verify it in the lab.

`topic` fills "Working with *Terraform*?". `cwd` is a glob list and the only signal that can match at session start. `cli` is a list of exact command names. Whether `signals` values are arrays is inferred from the limits ("10 x 256 characters"), not shown in the brief (not verified).

Matching is local. Nothing is reported to Anthropic. Suggestions show as a spinner tip, a session-start notification (`cwd` only) and a pinned entry in the `/plugin` Discover tab. Claude Code never installs automatically. In the terminal nothing shows until an admin lists the marketplace in managed `pluginSuggestionMarketplaces` (and declares its source through `extraKnownMarketplaces` or an allowlist entry). A recognised field over its limit invalidates the whole entry. A suggestion shows at most once every three sessions. `spinnerTipsEnabled: false` hides tips. ([relevance](https://code.claude.com/docs/en/plugins/relevance.md))

---

## 7. Limits, alternatives and trade-offs

- **Security.** "A Claude Code plugin you install can execute arbitrary code on your machine with your user privileges." Hooks run as shell commands outside the sandbox. Skills, commands and agents enter context as instructions. `bin/` goes on the Bash tool PATH. Permission rules apply to Claude's tool calls, not to code a plugin runs by itself. Review `hooks/hooks.json`, `.mcp.json` and `bin/` before installing. ([security](https://code.claude.com/docs/en/plugins/security.md)) This is why this topic installs only your own files.
- **Cost.** An enabled plugin adds cost to every session. The name and description of each model-invocable skill, agent and command sit in context every turn. `claude plugin details` shows an `Always-on` token figure. ([overview](https://code.claude.com/docs/en/plugins), [install](https://code.claude.com/docs/en/plugins/install.md))
- **Versioning.** (Hosted marketplaces. For a local-path marketplace, edits take effect at the next session start or `/reload-plugins` with no version change.) If `plugin.json` sets `version` and you change files without bumping it, `claude plugin update` says it is already at the latest version and users keep the old copy. Bump it each release, or omit it (a git marketplace then uses the commit SHA). Avoid renaming a published plugin. Change the label with `displayName`. If you must rename, add a `renames` entry to `marketplace.json` (5.9). Otherwise existing installs break with `Plugin "<name>" not found in marketplace`. ([publish](https://code.claude.com/docs/en/plugins/publish.md), [host-marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md))
- **Agent limits.** `permissionMode`, `hooks`, `mcpServers` and `initialPrompt` in agent frontmatter are ignored. ([components](https://code.claude.com/docs/en/plugins/components.md))
- **When not to use a plugin.** Keep the files standalone in `.claude/` while they serve one project or only you. ([create](https://code.claude.com/docs/en/plugins/create.md))
- **Alternative: no marketplace.** Use `--plugin-dir` or send a zip. ([publish](https://code.claude.com/docs/en/plugins/publish.md))
- **Maturity.** The layer is Emerging. Re-check the docs and your version gates. Evidence from the pages read: many version gates, `experimental.*` manifest keys, `npm` marketplace sources still "not yet implemented", and new features (`renames`, `relevance`, `command` sources, `engines`) appearing in recent versions. `claude plugin eval` is closest to **Experimental**: it is new and its results come from non-deterministic model runs. (Content team's reading of the docs; see Sources.)

### 7.1 Reviewing a third-party plugin (added 2026-11, deepening)

This topic installs only your own files. If you later consider someone else's plugin, the security page gives this procedure. ([security](https://code.claude.com/docs/en/plugins/security.md))

1. `claude plugin marketplace list` shows the source each marketplace was added from.
2. In a session open `/plugin`, select the plugin and read **Will install** (commands, agents, skills, hooks, MCP and LSP servers). For remote plugins it may only say `Component summary not available for remote plugin`.
3. Read the real source. The pane shows that a hook exists, not what it runs. Read `hooks/hooks.json`, `.mcp.json` and every file in `bin/`.
4. Clone it and run `claude --plugin-dir <plugin directory> plugin details <plugin name>` for a `Component inventory` without starting a session. After install, `claude plugin details <name>`.

Facts to hold on to:

- The trust warning starts "Plugins can run code on your computer, with access to your files and shell."
- Hooks, monitors, and MCP and LSP servers run outside the sandbox with full user permissions. Claude's own tool calls (including MCP tools and `bin/` commands through Bash) still follow permission rules.
- Auto-update can change reviewed files on disk.
- To remove: `claude plugin uninstall <plugin> --scope ...`. The cache stays 14 days. Delete `~/.claude/plugins/cache/<marketplace>/<plugin>/` to remove it now. Remove the marketplace too if its owner is untrusted.
- Integrity pins: `sha` on git sources, `sha256` on archives. The `claude-community` catalog pins nearly every entry to a commit SHA, and Claude Code refuses a different commit.
- Marketplace tiers: official names, community names (`claude-community`, `claude-plugins-community`, `healthcare`), and everything else is third-party.

Team advice (not from the docs): pin in this order of strength. First `sha256` or git `sha` on the entry, then the marketplace `ref` as a full SHA, then a version string. A version string alone is a label the author controls. Read the files in a clone, then install at `--scope local` first so it is easy to undo.

### 7.2 Versioning and release practice (added 2026-11, deepening)

What the docs say ([publish](https://code.claude.com/docs/en/plugins/publish.md), [cli-reference](https://code.claude.com/docs/en/plugins/cli-reference.md)):

- The manifest `version` is "not checked against semver". The pages read give no semver or changelog guidance.
- `claude plugin tag [path]` creates an annotated git tag `<name>--v<version>`, after checking that `plugin.json` and the marketplace entry agree on version. Flags: `--push`, `--dry-run`, `-f/--force`, `-m/--message` (`%s` = version), `--remote`. It exits 1 if there is no `version`, the tag exists, or the working tree is dirty.
- Tag releases when other plugins declare a version range on yours. Ranges resolve against `<plugin>--v<version>` tags.
- Pre-release checklist: permanent name, version policy, `claude plugin validate --strict`, local marketplace install, metadata and `README.md`, optionally `claude plugin eval`.

Team advice (not from the docs): use semver by convention (`MAJOR.MINOR.PATCH`). Keep a `CHANGELOG.md` at the plugin root. Bump `version` and tag in the same commit. Treat a renamed skill, a removed hook or a changed `userConfig` key as a breaking change, because users may have typed those names. `--push` publishes a tag, so use `--dry-run` first and push only when you decide to.

### 7.3 More limits (added 2026-11, deepening)

- **Cost of CI evals.** Every `eval` run and judge call is a real model call on your account. Gate cheaply: `validate --strict` on every change, `eval` on release branches or nightly with `--max-cost-usd` and pinned models. (Team advice; commands from the evals page.)
- **Audience.** A plugin with `bin/` or a stdio MCP server will not reach claude.ai users (see 3.11).
- **SDK.** The SDK takes a local path only. A CI job that wants an installed marketplace plugin can install it with `claude plugin install` first, then pass the `installPath` from `claude plugin list --json` (team advice; `--json` fields need v2.1.268+).
- **Not verified.** The latest Claude Code version number; the dependencies page; behaviour of a project-scope install from a local-path marketplace (not tested).

---

## 8. Common mistakes

| Mistake | How to spot it | Fix |
|---|---|---|
| Components inside `.claude-plugin/` | Plugin loads but skills are missing | Move `skills/`, `agents/` etc. to the plugin root. Run `/reload-plugins`. ([create](https://code.claude.com/docs/en/plugins/create.md)) |
| `hooks.json` without the top-level `"hooks"` key | `Couldn't load hooks from <path>` or `Hook load failed` | Add the wrapper and fix invalid JSON. ([troubleshooting](https://code.claude.com/docs/en/plugins/troubleshooting.md)) |
| Hook runs twice | Log lines appear twice per event | Delete the originals and the `hooks` object in `.claude/settings.json`. ([create](https://code.claude.com/docs/en/plugins/create.md)) |
| Hook path works with `--plugin-dir` but fails after install | Script not found after install | Use `${CLAUDE_PLUGIN_ROOT}/scripts/...`, quoted. ([troubleshooting](https://code.claude.com/docs/en/plugins/troubleshooting.md)) |
| Script not executable | Hook error on first fire | `chmod +x scripts/*.sh`. ([components](https://code.claude.com/docs/en/plugins/components.md)) |
| `--plugin-dir` points at the marketplace root | Nothing loads, no error | Point it at the plugin root, the folder with `.claude-plugin/plugin.json`. ([troubleshooting](https://code.claude.com/docs/en/plugins/troubleshooting.md)) |
| Marketplace entry `name` differs from manifest `name` | `Plugin "<name>" not found in marketplace "<m>"` | Make the two names equal. ([marketplaces](https://code.claude.com/docs/en/plugin-marketplaces)) |
| Missing source folder | Validate passes, install fails with `Source path does not exist: <path>` | Fix the `source` path. ([marketplaces](https://code.claude.com/docs/en/plugin-marketplaces)) |
| `..` in a path | `Path contains ".."` | Keep every path inside the plugin or marketplace. Manifest paths start with `./`. ([troubleshooting](https://code.claude.com/docs/en/plugins/troubleshooting.md)) |
| Reserved name such as `claude-kit` | Validate error: name is reserved | Pick another name. ([manifest](https://code.claude.com/docs/en/plugins/manifest-reference.md)) |
| Edit, no version bump (hosted marketplace) | `update` says already at latest version | Bump `version` or omit it. ([publish](https://code.claude.com/docs/en/plugins/publish.md)) |
| Expecting `permissionMode` in an agent to work | Agent ignores the setting, no error | Move the logic to plugin hooks. ([components](https://code.claude.com/docs/en/plugins/components.md)) |
| Forgetting `--scope` | Plugin appears in every project | Reinstall with `--scope local`. ([install](https://code.claude.com/docs/en/plugins/install.md)) |
| (added 2026-11, deepening) `enabledPlugins` committed but nothing installed | Teammate sees no plugin; Errors tab line ends `isn't installed here` | Each person runs `claude plugin install <name>@<marketplace> --scope project`. ([loading](https://code.claude.com/docs/en/plugins/loading.md)) |
| (added) `extraKnownMarketplaces` in an untrusted folder | Marketplace not registered, no message | Trust the folder, or use `claude plugin marketplace add ... --scope project`. ([org](https://code.claude.com/docs/en/plugins/org.md)) |
| (added) Marketplace added as a bare `url` with relative-path entries | Install fails: `its marketplace entry path does not stay inside the marketplace directory` | Use `github`, `git-subdir` or `archive` sources, or host in git. ([marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md)) |
| (added) `strict: false` plus component fields in the entry | `has conflicting manifests: both plugin.json and marketplace entry specify components` | Keep components in one place, or leave `strict` at `true`. ([marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md)) |
| (added) Renaming a published plugin with no `renames` | `Plugin "<name>" not found in marketplace` | Add a `renames` entry; keep it append-only. ([host-marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md)) |
| (added) MCP hook matcher on the server name only | Hook never fires | Match `mcp__plugin_<plugin>_<server>__<tool>`. ([components](https://code.claude.com/docs/en/plugins/components.md)) |
| (added) `.lsp.json` with a bad entry | Whole file skipped; `Invalid LSP server config for ".lsp.json"`; `validate` still passes | Fix the entry. Check the Errors tab, since `validate` does not read this file. ([components](https://code.claude.com/docs/en/plugins/components.md)) |
| (added) Shell-form hook using `${user_config.KEY}` | Rejected | Use exec-form `args` or the `CLAUDE_PLUGIN_OPTION_<KEY>` env var. ([manifest](https://code.claude.com/docs/en/plugins/manifest-reference.md)) |
| (added) Top-level `bin/` in a plugin meant for claude.ai | Org sync rejects it: `Plugin contains a top-level bin/ directory` | Use `scripts/` and `${CLAUDE_PLUGIN_ROOT}/scripts/<name>`. ([host-marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md)) |
| (added) SDK `plugins` path wrong | No error; plugin just missing | Check `plugins` and `plugin_errors` in the `init` message. ([agent-sdk/plugins](https://code.claude.com/docs/en/agent-sdk/plugins.md)) |
| (added) Plugin missing on turn 1 of a `-p` CI run | First prompt cannot see the skill | Set `CLAUDE_CODE_SYNC_PLUGIN_INSTALL=1`. ([org](https://code.claude.com/docs/en/plugins/org.md)) |
| (added) Same-named `--plugin-dir` plugin hides an installed one | The installed copy silently does not load | Check `claude --debug` for `overrides installed version`. ([loading](https://code.claude.com/docs/en/plugins/loading.md)) |
| (added) Version set in both `plugin.json` and the entry | `validate` warns `At install time, plugin.json wins` | Set it in one place. ([marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md)) |

To debug, check `/plugin` (Errors tab), `claude plugin validate`, or `claude --debug`, which writes to `~/.claude/debug/<session-id>.txt`. ([troubleshooting](https://code.claude.com/docs/en/plugins/troubleshooting.md))

---

## 9. Explain it back

Answer in your own words. Do not copy the lesson.

1. What does a plugin give you that standalone files in `.claude/` do not? Name two situations where you should still keep files standalone.
2. You package your kit and install it. A hook now fires twice, and a skill is called `/devkit:review-notes` instead of `/review-notes`. Explain both, and say what you would change.
3. A teammate offers you a plugin. What can it do on your machine, and what do you check before installing it?

Extra prompts (added 2026-11, deepening):

4. Your marketplace entry uses a `github` source with both `ref` and `sha`. A teammate deletes the tag. Does install still work? Why do you pin `sha`, and how does Claude Code compute the plugin's version for update checks?
5. You commit `enabledPlugins` to a repo. A new contributor says nothing loads. Name the three separate facts that must all be true, and where each is set.
6. You add an MCP server to your plugin. What is its tool name, why does a hook matcher on the server name alone never fire, and why must the server path use `${CLAUDE_PLUGIN_ROOT}`?

Stretch (team advice): break one thing on purpose (remove the `"hooks"` wrapper, or put a skill inside `.claude-plugin/`), run `claude plugin validate --strict`, and read the error. Write the committed-settings snippet from 5.8 in a separate fixture folder that you never open with `claude` (not in the fresh repo), and do not commit or push it.

Practical exercise (Lab-style): package the kit (yours or section 5), install it with `--scope local` in a fresh repository, and show the before and after test from 5.5. Do not push or publish anything.

---

## 10. Sources

All opened by the content team on 2026-11-26 (first nine) and 2026-11-27 (deepening pages), as recorded in resources.md.

- Overview: https://code.claude.com/docs/en/plugins
- Create a plugin: https://code.claude.com/docs/en/plugins/create.md
- Manifest reference: https://code.claude.com/docs/en/plugins/manifest-reference.md
- Components: https://code.claude.com/docs/en/plugins/components.md
- Marketplaces: https://code.claude.com/docs/en/plugin-marketplaces
- Install and manage: https://code.claude.com/docs/en/plugins/install.md
- Publish: https://code.claude.com/docs/en/plugins/publish.md
- Security: https://code.claude.com/docs/en/plugins/security.md
- Troubleshooting: https://code.claude.com/docs/en/plugins/troubleshooting.md

Added in the 2026-11-27 deepening (added 2026-11, deepening):

- Marketplace reference: https://code.claude.com/docs/en/plugins/marketplace-reference.md
- Manage plugins for your organization: https://code.claude.com/docs/en/plugins/org.md
- Host and maintain a marketplace: https://code.claude.com/docs/en/plugins/host-marketplace.md
- Plugin loading reference: https://code.claude.com/docs/en/plugins/loading.md
- Recommend plugins (relevance): https://code.claude.com/docs/en/plugins/relevance.md
- Plugins in the Agent SDK: https://code.claude.com/docs/en/agent-sdk/plugins.md
- Test plugins with evals: https://code.claude.com/docs/en/plugin-evals.md
- Plugin commands reference: https://code.claude.com/docs/en/plugins/cli-reference.md
