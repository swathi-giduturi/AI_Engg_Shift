# Resources: 4.5 Plugins: packaging and sharing extensions

Outcome: package the Lab 4 kit as a plugin, install it in a fresh repository and show it works. Prerequisites: 4.1 skills, 4.2 slash commands, 4.3 subagents, 4.4 hooks. JD: R2, R9.
Notes-for-content-team items that name 4.5: (a) "4.5 packages the Lab 4 kit"; give a fallback starter kit in case earlier work is unusable. (b) "4.5 comes before Lab 4 but packages a kit like it: give a small starter kit so 4.5 can be done before the lab exists." (c) "4.5 installs a plugin; install only from the learner's own local files. The learner approves before anything is pushed, posted or published." Apply all three. See section 7.

Sources (all opened this run, 2026-11-26). The Claude Code docs were restructured: plugin pages now live under /docs/en/plugins/...
- OVERVIEW = https://code.claude.com/docs/en/plugins
- CREATE = https://code.claude.com/docs/en/plugins/create.md
- MANIFEST = https://code.claude.com/docs/en/plugins/manifest-reference.md
- COMPONENTS = https://code.claude.com/docs/en/plugins/components.md
- MKT = https://code.claude.com/docs/en/plugin-marketplaces (redirected content titled "Create a marketplace"; same content as https://code.claude.com/docs/en/plugins/create-marketplace.md)
- INSTALL = https://code.claude.com/docs/en/plugins/install.md
- PUBLISH = https://code.claude.com/docs/en/plugins/publish.md
- SECURITY = https://code.claude.com/docs/en/plugins/security.md
- TROUBLE = https://code.claude.com/docs/en/plugins/troubleshooting.md (first ~100,000 of 101,198 characters read)

Sources added in the 2026-11-27 deepening pass (all opened 2026-11-27; the fetch tool summarises long pages, and where a page was long I read the saved output in full):
- MKTREF = https://code.claude.com/docs/en/plugins/marketplace-reference.md
- ORG = https://code.claude.com/docs/en/plugins/org.md
- HOST = https://code.claude.com/docs/en/plugins/host-marketplace.md
- LOAD = https://code.claude.com/docs/en/plugins/loading.md
- REL = https://code.claude.com/docs/en/plugins/relevance.md
- SDKP = https://code.claude.com/docs/en/agent-sdk/plugins.md
- EVAL = https://code.claude.com/docs/en/plugin-evals.md (first ~590 of its lines read; grader-type table and troubleshooting not read)
- CLI = https://code.claude.com/docs/en/plugins/cli-reference.md (read through `plugin validate`)
- COMP, MAN, SEC, PUB = the components.md, manifest-reference.md, security.md and publish.md pages above, re-opened for MCP, LSP, `bin/`, `userConfig`, review and release material.

## 1. Key facts

1. A Claude Code plugin is "a directory of skills, agents, hooks, MCP servers, or other components that Claude Code installs and loads as one unit". https://code.claude.com/docs/en/plugins
2. Skills, subagents, hooks and MCP servers all work standalone. Use a plugin to package several as one unit, share a setup, install in many projects, or publish versioned releases. Keep standalone while it serves one project or only you. https://code.claude.com/docs/en/plugins and https://code.claude.com/docs/en/plugins/create.md
3. The manifest is `.claude-plugin/plugin.json`. Only `name` is required. The manifest itself is optional: without it Claude Code loads components from the standard layout and names the plugin after the directory (with `--plugin-dir`) or the marketplace entry. https://code.claude.com/docs/en/plugins/manifest-reference.md
4. `plugin.json` fields used in this topic: `name` (required, kebab-case, becomes the prefix for every component, no spaces, `@`, `:` or path separators); `description` (text shown in `/plugin`); `version` (optional; setting it pins users to that version until you change it. Exception: the manifest reference says a plugin with a `command` source, a plugin from a marketplace hosted on claude.ai, and a plugin "loaded in place" from a marketplace added from a local path "aren't pinned by this field"); `author` (object, `name` required, `email` and `url` optional); also `displayName`, `homepage`, `repository`, `license`, `keywords`, `userConfig`, `dependencies`, `defaultEnabled`. https://code.claude.com/docs/en/plugins/manifest-reference.md
5. Standard layout, all at the plugin root: `.claude-plugin/plugin.json`; `skills/<name>/SKILL.md`; `commands/` (flat Markdown files, "the older form of skills. Use `skills/` for new plugins"); `agents/` (one Markdown file per subagent); `hooks/hooks.json`; `.mcp.json`; `bin/`; also `scripts/` as a convention only (not looked for by Claude Code). https://code.claude.com/docs/en/plugins/create.md and https://code.claude.com/docs/en/plugins/manifest-reference.md and https://code.claude.com/docs/en/plugins/components.md
6. Warning: "Only `plugin.json` goes inside `.claude-plugin/`. Components saved there don't load." Symptom of a wrong layout: plugin loads but skills are missing. Fix: move `skills/` etc. to the plugin root and run `/reload-plugins`. https://code.claude.com/docs/en/plugins/create.md and https://code.claude.com/docs/en/plugins/troubleshooting.md
7. Namespacing: plugin skills and agents get the plugin name as prefix. Skill `skills/review/SKILL.md` in `my-plugin` runs as `/my-plugin:review` (a frontmatter `name` replaces only the last segment). `commands/db/migrate.md` becomes `/my-plugin:db:migrate`. Agent `reviewer` becomes `my-plugin:reviewer` and can be invoked with `@agent-my-plugin:security-reviewer` style names. Hooks have no prefix. https://code.claude.com/docs/en/plugins/components.md and https://code.claude.com/docs/en/plugins/create.md
8. Converting a standalone `.claude/` setup (CREATE steps): `mkdir -p my-plugin/.claude-plugin`; write `plugin.json`; `cp -r .claude/commands my-plugin/`, `cp -r .claude/agents my-plugin/`, `cp -r .claude/skills my-plugin/`; `mkdir -p my-plugin/hooks` and copy the `hooks` object from `.claude/settings.json` into `my-plugin/hooks/hooks.json` ("The format is the same"); test with `claude --plugin-dir ./my-plugin`. https://code.claude.com/docs/en/plugins/create.md
9. While originals remain under `.claude/` they stay loaded beside the plugin copies. Skills and agents do not collide (prefix), but hooks have no prefix, so a hook in both settings and `hooks/hooks.json` "runs twice each time its event fires". Delete the originals and the settings `hooks` object after confirming the plugin works. https://code.claude.com/docs/en/plugins/create.md
10. `hooks/hooks.json` has a top-level `"hooks"` key whose value has the same shape as `hooks` in a settings file. A file with only the event map and no wrapper "fails to load". Errors: `Couldn't load hooks from <path>`, `Failed to load hooks from <path>`, `Hook load failed` (fix invalid JSON or missing top-level `hooks` key). https://code.claude.com/docs/en/plugins/manifest-reference.md and https://code.claude.com/docs/en/plugins/troubleshooting.md
11. Plugin hooks are registered when a session loads the plugin and fire on their events from then on; narrow with `matcher`. Hook event names are case-sensitive (`PostToolUse`). Hook scripts bundled in the plugin are referenced as `"${CLAUDE_PLUGIN_ROOT}/scripts/format.sh"` (quote the variable in shell-form commands); scripts must be executable. https://code.claude.com/docs/en/plugins/components.md and https://code.claude.com/docs/en/plugins/troubleshooting.md
12. Path variables: `${CLAUDE_PLUGIN_ROOT}` = absolute path of the installed plugin version (changes on update, do not write state there); `${CLAUDE_PLUGIN_DATA}` = `~/.claude/plugins/data/<id>/`, survives updates; `${CLAUDE_PROJECT_DIR}` = project root. They are substituted in hook commands, MCP/LSP config and skill/command/agent Markdown, but are not in the environment of commands Claude runs through the Bash tool. https://code.claude.com/docs/en/plugins/manifest-reference.md
13. For hosted or remote marketplaces, installed plugins are copied into a cache and loaded from there (a local-path marketplace is read in place, see fact 31), so a path reaching outside the plugin directory points at nothing. A hook path that works with `--plugin-dir` but fails after install should be written with `${CLAUDE_PLUGIN_ROOT}`. A manifest path with `..` gives `Path contains ".." which could be a path traversal attempt`. Component paths in the manifest must start with `./`. https://code.claude.com/docs/en/plugins/troubleshooting.md and https://code.claude.com/docs/en/plugins/manifest-reference.md
14. Plugin subagent frontmatter: supported fields are `name`, `description`, `model`, `effort`, `maxTurns`, `autoCompactWindow`, `tools`, `disallowedTools`, `skills`, `memory`, `background`, `omitClaudeMd`, `isolation` (only valid value `"worktree"`), `color`, and the `cacheTtl` key of `experimental`. Ignored fields: `permissionMode`, `hooks`, `mcpServers`, `initialPrompt` (an agent file cannot add hooks or MCP servers on its own; add them as plugin hooks / MCP servers). This matters when moving a 4.3 subagent into a plugin. https://code.claude.com/docs/en/plugins/components.md
15. A `CLAUDE.md` at the plugin root is not loaded as context; `claude plugin validate` warns `CLAUDE.md at the plugin root is not loaded as project context`. Put instructions in a skill. https://code.claude.com/docs/en/plugins/components.md
16. Validate: `claude plugin validate ./my-first-plugin` prints `✔ Validation passed` or `✘ Validation failed` with the field to fix. It checks the manifest and the frontmatter of every skill, agent and command file. `--strict` also fails on warnings (e.g. unknown top-level field, non-kebab-case `name`, missing `version`/`description`/`author`). Messages include `No manifest found in directory. Expected .claude-plugin/marketplace.json or .claude-plugin/plugin.json`, `Invalid JSON syntax: <parse error>`, `Path not found: <path>...`, `No frontmatter block found`, `Unknown field '<key>'`. https://code.claude.com/docs/en/plugins/create.md and https://code.claude.com/docs/en/plugins/manifest-reference.md and https://code.claude.com/docs/en/plugins/troubleshooting.md
17. Try without installing: `claude --plugin-dir ./my-first-plugin` loads a directory (or `.zip`) for that session only; repeat the flag for several. After editing files, run `/reload-plugins` (prints one `Reloaded:` line with counts; on failures adds `N errors during load. Run /plugin for details.`). `--plugin-dir` must point at the plugin root (the dir containing `.claude-plugin/plugin.json`), not a marketplace root, or nothing loads and no error shows. https://code.claude.com/docs/en/plugins/create.md and https://code.claude.com/docs/en/plugins/troubleshooting.md
18. Inspect a plugin: in a session `/plugin` has tabs **Discover**, **Installed**, **Marketplaces**, **Errors**; in the shell `claude plugin list` (shows Version, Scope, `Status: ✔ enabled`) and `claude plugin details <name>` (prints a `Component inventory`, e.g. `Skills (1)  hello`). Errors seen in the Errors tab: `<component> path not found: <path>`, `<component> path escapes plugin directory: <path>`. https://code.claude.com/docs/en/plugin-marketplaces and https://code.claude.com/docs/en/plugins/create.md and https://code.claude.com/docs/en/plugins/manifest-reference.md
19. A marketplace is a directory or repo with `.claude-plugin/marketplace.json`; it is "a catalog, not a hosted store". Required: top-level `name`, `owner`, `plugins` array; each plugin entry needs `name` and `source`. A relative `source` is written from the marketplace root (the directory containing `.claude-plugin/`), e.g. `"./plugins/my-first-plugin"`. https://code.claude.com/docs/en/plugin-marketplaces
20. Local install loop (from MKT): `claude plugin validate ./my-marketplace/plugins/my-first-plugin`; `claude plugin validate ./my-marketplace`; `claude plugin marketplace add ./my-marketplace` prints `✔ Added marketplace: my-marketplace (declared in user settings)`; `claude plugin install my-first-plugin@my-marketplace` prints `✔ Installed plugin: my-first-plugin@my-marketplace (scope: user)`. Install id = entry `name` + `@` + marketplace `name`. Remove with `claude plugin marketplace remove my-marketplace` (also uninstalls its plugins). https://code.claude.com/docs/en/plugin-marketplaces
21. Marketplace entry gotchas: path with `..` is reported by validate (`Path contains "..": ./../plugins/my-first-plugin`); a missing directory passes validate but fails at install with `Source path does not exist: <path>`; entry `name` must equal the manifest `name`, else installing by the manifest name gives `Plugin "<manifest-name>" not found in marketplace "<marketplace>"`. A marketplace named with an official name is refused: `The name '<name>' is reserved for official Anthropic marketplaces`. https://code.claude.com/docs/en/plugin-marketplaces
22. A plugin `name` starting with `claude-`, `anthropic-`, `anthropics-` or `cc-plugin-`, or equal to `claude`, `anthropic`, `claude-code`, etc., is a validate error (`Plugin name "<name>" is reserved: it passes as one of Anthropic's own`). Avoid these in the kit name. https://code.claude.com/docs/en/plugins/manifest-reference.md
23. Install scopes: **user** (every project on this machine; entry in `~/.claude/settings.json`), **project** (everyone in the repo; `.claude/settings.json`, committed; each collaborator still runs `claude plugin install <name>@<marketplace> --scope project`), **local** (you, this repo only; `.claude/settings.local.json`). Local overrides project overrides user. Shell `claude plugin install` defaults to user scope; pass `--scope project` or `--scope local`. https://code.claude.com/docs/en/plugins/install.md
24. In a session, `/plugin install <name>@<marketplace>` opens the details panel to review and pick a scope rather than installing at once; `/plugin marketplace add ./my-marketplace` registers a local marketplace (start relative paths with `./` or `../`). After install, `/` lists skills as `/<plugin>:<skill>`; the summary ends `Plugin is now active.` or `Run /reload-plugins to apply.` Manage: `claude plugin disable|enable|uninstall <name>@<marketplace>`, `claude plugin update <plugin>@<marketplace>`. https://code.claude.com/docs/en/plugins/install.md
25. Plugins can also be shared without a marketplace: send the directory or a `.zip`; the recipient loads it with `claude --plugin-dir ./deploy-helper` (one session) or moves it under `~/.claude/skills/` with its `.claude-plugin/plugin.json` (every session). Adding `.claude-plugin/marketplace.json` to the repo enables install by name and updates by command. https://code.claude.com/docs/en/plugins/publish.md
26. Versioning: if `plugin.json` sets `version` and you push changes without bumping it, `claude plugin update` prints `<name> is already at the latest version (1.0.0).` and users keep the old copy. Either bump `version` each release or omit it (git-hosted marketplace then uses the commit SHA). Never rename a published plugin; changing `name` loses existing installs (unless the marketplace adds a `renames` entry, see D22 in the deepening section). For a local-path marketplace, edits take effect at next session start or `/reload-plugins` with no version change. https://code.claude.com/docs/en/plugins/publish.md and https://code.claude.com/docs/en/plugin-marketplaces
27. Security: "A Claude Code plugin you install can execute arbitrary code on your machine with your user privileges." Plugin hooks and monitors run as shell commands outside the sandbox; skills, commands and agents enter context as instructions; `bin/` goes on the Bash tool PATH. Review `hooks/hooks.json`, `.mcp.json`, `bin/` before installing; `claude plugin details <name>` lists the component inventory. Permission rules apply to Claude's tool calls, not to code a plugin runs by itself. https://code.claude.com/docs/en/plugins/security.md
28. An enabled plugin adds cost to every session: the name and description of each model-invocable skill/agent/command sit in context every turn. `claude plugin details <name>` shows an `Always-on` token figure. https://code.claude.com/docs/en/plugins and https://code.claude.com/docs/en/plugins/install.md
29. `claude -p` (non-interactive) does not run `/plugin` (`/plugin isn't available in this environment.`) but already-installed plugins load; install from the shell instead. The Agent SDK loads plugins via its `plugins` option (opened 2026-11-27, see D33 below: https://code.claude.com/docs/en/agent-sdk/plugins.md). https://code.claude.com/docs/en/plugins/install.md
30. Pre-release checklist from PUBLISH: choose permanent kebab-case name; decide version policy; `claude plugin validate --strict ./your-plugin`; install from a local marketplace and start a session; fill `description`, `author`, `homepage`, `repository` and add `README.md`; optionally run `claude plugin eval` (opened 2026-11-27, see D36 below: https://code.claude.com/docs/en/plugin-evals.md). https://code.claude.com/docs/en/plugins/publish.md
31. MKT "Test an edit to a plugin": "In the walkthrough, you added `my-marketplace` from a local directory with a relative-path `source`. With that setup, Claude Code reads the plugin's files directly from `my-marketplace/plugins/`. Your edits take effect at the next session start or when you run `/reload-plugins` in a session, with no change to the plugin's `version`." and "People who install from your hosted marketplace get a copy in the plugin cache instead." (Counts as the 31st fact; the list exceeds 30 because of this fix-list addition.) https://code.claude.com/docs/en/plugin-marketplaces

### 1b. Marketplace source types and pinning (added 2026-11, deepening)

D1. A plugin entry's `source` is either a relative-path string or an object whose own `source` key names the type, e.g. `"source": { "source": "github", "repo": "your-org/formatter" }`. Plugin source types and fields: relative path (the string itself; must start with `./`; `"."` = root); `github` (`repo`, `ref`, `sha`; GitHub `owner/repo`); `url` (`url`, `ref`, `sha`; any git repository by URL); `git-subdir` (`url`, `path`, `ref`, `sha`; one subdirectory, sparse checkout); `npm` (`package`, `version`, `registry`); `archive` (`url`, `sha256`; zip over HTTPS); `command` (`command`, `timeout`, `mode`; a directory printed by a command run on the user's machine). Use a relative path for a plugin inside the marketplace repo itself, `git-subdir` for a subdirectory of another repo. https://code.claude.com/docs/en/plugins/marketplace-reference.md
D2. `ref` = a branch or tag (default: the repo's default branch). `sha` = a full 40-character lowercase commit SHA. If both are set, Claude Code checks out `sha`; on most hosts (GitHub, GitLab, Bitbucket) install still works if the `ref` branch or tag was later deleted, provided the commit is reachable. Some servers (example given: AWS CodeCommit) cannot fetch by SHA, so `ref` must still exist there. `ref`/`sha` are shared by `github`, `url` and `git-subdir`. https://code.claude.com/docs/en/plugins/marketplace-reference.md
D3. The `url` plugin source takes a full git URL (`https://`, `http://`, `file://` or `git@`); it does not take `owner/repo` shorthand. `git-subdir` `url` accepts a full URL or GitHub `owner/repo`; over https/SSH Claude Code asks the server for a partial clone, so a plugin in a large monorepo installs without downloading the rest. https://code.claude.com/docs/en/plugins/marketplace-reference.md
D4. `npm` source: `package` is a registry name (`@your-org/formatter`), a name with version appended, or an https tarball link; `version` is a version, semver range or dist-tag (omit = `latest`); `registry` is a URL for a non-default registry (must be https unless it is the user's own default registry). The package's `preinstall`/`postinstall` scripts never run and its dependencies are not installed during the fetch. Refused `package` values include a git address, a folder or `file:` path, an `npm:` alias, and tarball links on github.com, gist.github.com, gitlab.com, bitbucket.org or git.sr.ht (with one GitLab registry exception). A `package` containing `..` gives `Invalid input` on the source. https://code.claude.com/docs/en/plugins/marketplace-reference.md
D5. `archive` source: `url` must be `https://` and cannot point at a loopback, link-local or cloud-metadata host; `sha256` is 64 hex characters and, when set, a non-matching download is refused (error name: "Plugin archive integrity check failed"). Download limits: 256 MiB, 120 seconds, at most five redirects; extraction limits 100,000 entries, 512 MiB per file, 1 GiB total, compression ratio 50x. Validate warns `Plugin "x" fetches its archive with a headersHelper but sets no sha256 pin`. https://code.claude.com/docs/en/plugins/host-marketplace.md and https://code.claude.com/docs/en/plugins/marketplace-reference.md
D6. `command` source: `command` prints the plugin directory's absolute path as one line and exits 0 (printable ASCII, at most 500 characters, run through `sh` or `cmd.exe` from the home directory); `timeout` 1 to 600 seconds, default 60; `mode` is `copy` (default; copied into the cache, version is a hash of the files; limits 256 MiB and 20,000 entries) or `link` (loaded in place through links; not on Windows). Claude Code shows the command for review and asks `Run this command now? [y/N]` (`-y/--yes` or `--accept-command <sha256>` to accept non-interactively), runs it again once per session, and administrators can block these with `disableCommandPluginSources`. https://code.claude.com/docs/en/plugins/marketplace-reference.md and https://code.claude.com/docs/en/plugins/cli-reference.md and https://code.claude.com/docs/en/plugins/org.md
D7. Do not confuse plugin sources with marketplace sources (where `marketplace.json` itself comes from). Marketplace source types: `url` (direct link to a `marketplace.json`, fields `url`, `headers`, `headersHelper`), `git` (`url`, `ref`, `path`, `sparsePaths`), `github` (`repo`, `ref`, `path`, `sparsePaths`), `file`, `directory`, `settings` (inline catalog), `npm` (declared but `NPM marketplace sources not yet implemented`). A marketplace added as a bare `url` downloads only that file, so relative-path plugin entries cannot resolve (install fails with `its marketplace entry path does not stay inside the marketplace directory`); give each entry a `github`/`git-subdir`/`archive` source or host the marketplace in a git repo. https://code.claude.com/docs/en/plugins/marketplace-reference.md and https://code.claude.com/docs/en/plugins/host-marketplace.md
D8. To keep refreshes from moving a `github` or `git` marketplace off a reviewed commit, set the marketplace source's `ref` to the full commit SHA (needs Claude Code v2.1.324 or later; refused for reserved official names). A plugin entry with its own remote source can still update, so pin it as well with `sha`. https://code.claude.com/docs/en/plugins/marketplace-reference.md
D9. `strict` (entry field, default `true`): with no `plugin.json`, the entry is the manifest. With `plugin.json` present and `strict: true`, the entry's `commands`, `agents`, `skills`, `outputStyles`, `themes` are appended and its `hooks` matchers replace the manifest's per event. With `strict: false` and any of those component fields in the entry, the plugin fails to load with `Plugin <name> has conflicting manifests: both plugin.json and marketplace entry specify components`. Entry `hooks` must be an inline object; a file path or array passes `validate` but fails at load with `not yet supported in a marketplace entry`. https://code.claude.com/docs/en/plugins/marketplace-reference.md
D10. Other marketplace.json fields: `metadata.pluginRoot` (bare names like `"formatter"` resolve under it; v2.1.239+), entry `engines` (`{"claude-code": ">=2.1.400"}`; v2.1.323+; Claude Code v2.0.15 to v2.1.75 reject the whole marketplace if any entry has it), `defaultEnabled`, `category`, `tags`, `dependencies`, `relevance`, `headers`/`headersHelper`, `forceRemoveDeletedPlugins`, `renames`, `allowCrossMarketplaceDependenciesOn`. Unknown keys are ignored at load and reported as warnings by `validate`. Marketplace `name` rules: letters, digits, `.`, `_`, `-`, starting with a letter or digit; many names are reserved (e.g. `claude-plugins-official`, `inline`, `skills-dir`, names starting `claudeai-`). https://code.claude.com/docs/en/plugins/marketplace-reference.md
D11. Computed version, for every source type except `command`: (1) `version` in the plugin manifest, (2) `version` in the marketplace entry, (3) otherwise by source: `github`/`url`/`git-subdir` = commit SHA shortened to 12 characters; `archive` = SHA-256 digest shortened to 12; relative path inside a git-hosted marketplace = commit SHA; local directory not in git = `unknown`; `npm` = `unknown`. `command` sources always use a hash of the output (`<manifest version>-<hash>` if the manifest sets one). Update detection compares this value. https://code.claude.com/docs/en/plugins/loading.md

### 1c. Team and organisation rollout (added 2026-11, deepening)

D12. Managed settings (cannot be overridden by users) register a marketplace and force-install plugins with two keys: `extraKnownMarketplaces` (keyed by the marketplace's own `name`, each with a `source` object and optional `autoUpdate`) and `enabledPlugins` (`"plugin-name@marketplace-name": true`). They take effect at the start of the user's next session. `true` force-enables, `false` blocks at every scope and hides the plugin. https://code.claude.com/docs/en/plugins/org.md
D13. Per repository: put `extraKnownMarketplaces` and `enabledPlugins` in the repo's `.claude/settings.json`. `extraKnownMarketplaces` applies only in a folder the contributor has trusted (workspace trust dialog); in an untrusted folder it is ignored without a message, and in `-p` runs only if the user already accepted trust interactively or `hasTrustDialogAccepted` is set in `~/.claude.json`. `enabledPlugins` alone does not install anything: each contributor runs `claude plugin install <name>@<marketplace> --scope project`; until then the `/plugin` Errors tab shows a line ending `isn't installed here`. Contributors need no install if a local `directory`/`file` marketplace lists the plugin by relative path. https://code.claude.com/docs/en/plugins/org.md and https://code.claude.com/docs/en/plugins/loading.md
D14. `claude plugin marketplace add your-org/your-marketplace --scope project`, run once from the shell in the repo, writes the registration into `.claude/settings.json` to commit; teammates who trust the folder get the marketplace registered. Claude Code does not scan a project's `.claude/plugins/` directory; share via `enabledPlugins` in `.claude/settings.json` or a plugin folder under `.claude/skills/`. https://code.claude.com/docs/en/plugins/host-marketplace.md and https://code.claude.com/docs/en/plugins/loading.md
D15. `enabledPlugins` can come from six sources, lowest to highest precedence: `--add-dir`, `user` (`~/.claude/settings.json`), `project` (`.claude/settings.json`), `local` (`.claude/settings.local.json`), `flag` (`--settings`), `managed`. Merged key by key. To opt out of a project-enabled plugin on your machine, set it `false` in `.claude/settings.local.json`. A higher source overriding you shows `Disabled in ~/.claude/settings.json but still loads`. https://code.claude.com/docs/en/plugins/loading.md
D16. Managed delivery: server-managed settings (claude.ai admin console, Owner role), MDM (plist on macOS, registry value on Windows), or `managed-settings.json` (plus a `managed-settings.d/` drop-in directory). By default only the first source that delivers a key applies (server, then MDM, then file); `managedSourcesBehavior: "merge"` applies all. https://code.claude.com/docs/en/plugins/org.md
D17. Policy keys: `strictKnownMarketplaces` (allowlist of marketplace sources; `[]` blocks all including the official marketplace; alias `allowedMarketplaces`), `blockedMarketplaces` (blocklist, checked first), `disableSideloadFlags` (rejects `--plugin-dir`, `--plugin-url`, `--agents`, the SDK `plugins` option, `CLAUDE_CODE_PLUGIN_DIRS`), `strictPluginOnlyCustomization`, `pluginTrustMessage` (text appended to the install trust warning), `disableCommandPluginSources`, `pluginSuggestionMarketplaces`, `syncClaudeAiPlugins`. An allowlist without `{ "source": "skills-dir" }` stops skills-directory plugins loading. Blocked add error contains `is blocked by enterprise policy`. Allowlist entries match source exactly (repo, ref, path); `hostPattern`/`pathPattern` are regexes; `{"source":"github","repo":"your-org/*"}` wildcard needs v2.1.223+. https://code.claude.com/docs/en/plugins/org.md and https://code.claude.com/docs/en/plugins/marketplace-reference.md
D18. Containers and CI: in `-p`/CI runs plugins install in the background, so one can be missing on turn 1; set `CLAUDE_CODE_SYNC_PLUGIN_INSTALL=1` to wait. For images that cannot clone at runtime: build a seed with `CLAUDE_CODE_PLUGIN_CACHE_DIR=/opt/claude-seed claude plugin marketplace add ...` and `... claude plugin install ...`, then set `CLAUDE_CODE_PLUGIN_SEED_DIR=/opt/claude-seed` at runtime (several seeds separated by `:` on Unix); the seed is read-only, `autoUpdate` forced off, and seed plugins still need `enabledPlugins`. For private repos on GitHub Actions export a token as `GH_TOKEN` then `gh auth setup-git` (default workflow token only reaches its own repo). Verify with `claude -p --output-format stream-json --verbose`: the `init` event lists `plugins`. https://code.claude.com/docs/en/plugins/org.md

### 1d. Hosting and maintaining a marketplace (added 2026-11, deepening)

D19. Hosts and the command users run: GitHub `/plugin marketplace add your-org/your-marketplace`; other git hosts need the full URL (`owner/repo` shorthand always means github.com); a hosted file `https://.../marketplace.json`; a shared directory path. Append `#<ref>` to pin a branch or tag of the catalog (`your-org/your-marketplace#stable`). Users install with `/plugin install code-formatter@your-marketplace`. https://code.claude.com/docs/en/plugins/host-marketplace.md
D20. Private marketplaces: Claude Code runs `git` on the user's machine with prompts off and relies on existing credentials. It has no git token of its own and `marketplace.json` has no field for one. GitHub `owner/repo` probes `ssh -T git@github.com` and clones over SSH, else HTTPS; `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1` skips the probe. SSH keys must work without a passphrase prompt (e.g. `ssh-agent`) and the host must be in `known_hosts`. HTTPS uses the git credential helper but cannot prompt and ignores `GIT_ASKPASS`; on GitHub run `gh auth login` then `gh auth setup-git`. A bare `GITHUB_TOKEN` in the environment does not authenticate the background check unless a credential helper (e.g. `gh`) reads it. https://code.claude.com/docs/en/plugins/host-marketplace.md
D21. Auto-update: off for third-party marketplaces by default and `marketplace.json` has no field to turn it on. A user toggles it under **Marketplaces** in `/plugin`, or an admin sets `"autoUpdate": true` on the managed `extraKnownMarketplaces` entry (then the user toggle is refused with `Auto-update for '<name>' is set by...`). It runs in the background after the first message plus a random delay up to ten minutes; default on for official marketplaces such as `claude-plugins-official`. `DISABLE_UPDATES=1`, `DISABLE_AUTOUPDATER=1` or `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` turn the pass off unless `FORCE_AUTOUPDATE_PLUGINS=1`. Without it: `/plugin marketplace update <name>` or `claude plugin update <plugin>@<name>`. After an update, run `/reload-plugins`; monitors need a restart. Auto-update skips plugins whose entry declares a `headersHelper`. A private repo whose background check cannot authenticate is re-cloned; `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE=1` keeps the old checkout instead. https://code.claude.com/docs/en/plugins/host-marketplace.md and https://code.claude.com/docs/en/plugins/loading.md and https://code.claude.com/docs/en/plugins/org.md
D22. Renaming and removing: a plugin `name` is its identifier (used in `enabledPlugins`, `pluginConfigs`, `/plugin install`); change the label with `displayName` instead. If you must rename, add a top-level `renames` map to `marketplace.json` (`"formatter": "code-formatter"`, or `null` for a removed plugin); Claude Code rewrites old keys in user/project/local settings (managed settings cannot be rewritten, so the notice recurs). Treat `renames` as append-only; `claude plugin validate .` rejects a chain with `renames.<name>: chain does not resolve`. Without `renames`, users see `Plugin "<name>" not found in marketplace`. `"forceRemoveDeletedPlugins": true` makes Claude Code uninstall plugins removed from the catalog at session start (user, project, local scopes; managed-only installs stay). There is no deprecation state and no per-audience entries; host separate marketplaces for separate audiences. https://code.claude.com/docs/en/plugins/host-marketplace.md
D23. Release channels: host two marketplaces with different `name` values whose entries point at different `ref` values of the same plugin; give the refs different versions or omit `version`. Symlinks inside a plugin directory: preserved if they resolve inside the plugin, dereferenced if they resolve elsewhere in the same marketplace, skipped if outside the marketplace. Keep plugin files out of Git LFS: the clone never downloads LFS content, so they arrive as pointer files. https://code.claude.com/docs/en/plugins/host-marketplace.md
D24. Cache and on-disk records under `~/.claude/plugins/` (or `CLAUDE_CODE_PLUGIN_CACHE_DIR`): `known_marketplaces.json` (source, installLocation, lastUpdated, autoUpdate; one per user), `installed_plugins.json` (scope, installPath, version), `cache/<marketplace>/<plugin>/<version>/`, `data/<plugin-id>/`, `marketplaces/<name>/`. Relative-path plugins from a local-path marketplace and `--plugin-dir` plugins load in place; every other marketplace plugin is copied to the cache. Old version directories get an `.orphaned_at` marker and are removed after 14 days. Plugin ids end `@<marketplace>`, `@inline` (`--plugin-dir`), `@skills-dir`, or `@synced`. https://code.claude.com/docs/en/plugins/loading.md
D25. Name conflicts, highest precedence first: managed-settings `enabledPlugins` id; enabled `--plugin-dir`/`--plugin-url`/`CLAUDE_CODE_PLUGIN_DIRS` plugin (silently replaces a same-named installed plugin; only `--debug` log records `Plugin "<name>" from --plugin-dir overrides installed version`); installed marketplace plugin; skills-directory plugin; synced claude.ai plugin. Two plugins with the same manifest name: only one registers its `hooks/hooks.json` hooks. https://code.claude.com/docs/en/plugins/loading.md

### 1e. MCP servers, LSP servers, `bin/` and `userConfig` in a plugin (added 2026-11, deepening)

D26. MCP: declare servers in `.mcp.json` at the plugin root (`mcpServers` wrapper optional) or via the manifest `mcpServers` key (path, inline map, `.mcpb`/`.dxt` bundle path or https URL, or an array; later names replace earlier). Server name shown in `/mcp` is `plugin:<plugin>:<server>`; tool names are `mcp__plugin_<plugin>_<server>__<tool>` (use this in permission rules and hook matchers; a matcher on the server name alone never fires). `${CLAUDE_PLUGIN_ROOT}` is substituted in `command`, `args`, `env`. On `/reload-plugins`, unchanged servers keep their connection. `claude plugin validate` checks MCP entries from v2.1.281. A local stdio server does not run on claude.ai; use an https URL there. https://code.claude.com/docs/en/plugins/components.md and https://code.claude.com/docs/en/plugins/manifest-reference.md
D27. Trust limits on repository plugins: a project-scope plugin loads only after the workspace trust check; MCP servers it declares go through the same per-server approval as a project `.mcp.json`; servers declared as an MCP bundle or from a file outside the plugin directory are skipped; background monitors do not load. None of this applies to a plugin under your own `~/.claude/skills/`. https://code.claude.com/docs/en/plugins/loading.md
D28. LSP: declare in `.lsp.json` at the plugin root. The file maps server name directly to config, with no wrapper. Required per server: `command` (binary name; no spaces unless it starts with `/`) and `extensionToLanguage` (at least one extension starting with `.`). Optional: `args`, `transport` (`stdio` default; `socket` accepted but runs over stdio), `env`, `initializationOptions`, `settings`, `workspaceFolder`, `startupTimeout`, `shutdownTimeout`, `requestTimeout` (default 60000 ms, v2.1.288+), `restartOnCrash` (default true), `maxRestarts`, `diagnostics` (default true). Unknown key = error. The plugin does not install the language server binary; missing binary logs `LSP server <name> failed to start` under `claude --debug`; two servers claiming one extension give the warning `LSP server "<name>" is not used for <ext> files`. `claude plugin validate` does not read `.lsp.json`; an invalid entry skips the whole file with `Invalid LSP server config for ".lsp.json"` in the Errors tab. Server stdout must carry only protocol messages (headers up to 64 KiB, body up to 32 MiB); log to stderr. https://code.claude.com/docs/en/plugins/components.md and https://code.claude.com/docs/en/plugins/manifest-reference.md
D29. `bin/` at the plugin root: files are on the PATH of the Bash tool's shell while the plugin is enabled, so Claude (or a skill's instructions) can run them as bare commands; `chmod +x` required. Plugin `bin/` directories come after the user's own PATH entries so a plugin cannot shadow `git` or `ls`. claude.ai and Cowork do not install a plugin with a top-level `bin/`; claude.ai org sync rejects it with an error starting `Plugin contains a top-level bin/ directory` (use `scripts/` and `${CLAUDE_PLUGIN_ROOT}/scripts/<name>`). https://code.claude.com/docs/en/plugins/components.md and https://code.claude.com/docs/en/plugins/host-marketplace.md
D30. `userConfig` (manifest key): each option is a strict object (unknown key = error, plugin does not load). Keys: letters, digits, underscores, no leading digit. Fields: `type` (required: `string`, `number`, `boolean`, `directory`, `file`), `title` (required), `description` (required), `required`, `default`, `options` (string only; needs v2.1.271+; declaring it blocks older versions from loading the plugin), `multiple`, `sensitive`, `min`/`max`. Non-sensitive values are saved under `pluginConfigs` in the user's `settings.json`; `sensitive: true` values go to the platform credential store and the dialog masks input. Reference with `${user_config.KEY}` (MCP/LSP config, exec-form hook `args`, skill and agent content; a sensitive value in skill/agent content becomes a placeholder) or the env var `CLAUDE_PLUGIN_OPTION_<KEY>` (uppercased; exported to hook processes). Shell-form hook commands, monitor commands and MCP `headersHelper` reject `${user_config.*}`. The dialog opens in `/plugin` on install or enable, or via `/plugin configure <plugin>@<marketplace>`. `claude plugin install` never prompts: use `--config KEY=VALUE` (repeatable) or `claude plugin configure <name@marketplace> --values-stdin < values.json` (v2.1.285+; prints `Configuration saved. Restart Claude Code to apply it.`). https://code.claude.com/docs/en/plugins/manifest-reference.md and https://code.claude.com/docs/en/plugins/components.md and https://code.claude.com/docs/en/plugins/cli-reference.md
D31. Hook scripts that need dependencies: Claude Code installs Node.js dependencies automatically when it caches a marketplace plugin, only if the plugin root has both `package.json` and a supported lockfile (`bun.lock`, `npm-shrinkwrap.json`, `package-lock.json`; `yarn.lock`, `pnpm-lock.yaml`, `bun.lockb` are skipped), registry packages only, `--ignore-scripts`, 60-second timeout, cannot be turned off. It does not run for a plugin loaded in place from a local-path marketplace. Otherwise install into `${CLAUDE_PLUGIN_DATA}` from a `SessionStart` hook. https://code.claude.com/docs/en/plugins/loading.md and https://code.claude.com/docs/en/plugins/components.md

### 1f. Relevance suggestions (added 2026-11, deepening)

D32. A marketplace operator adds a `relevance` object to an entry: `topic` (optional string, max 64 characters; fills "Working with *topic*?") and `signals`. Signals: `cwd` (glob patterns against the working directory; the only signal that can match at session start; 10 x 256 characters), `cli` (exact command names; first token after env assignments and `sudo`, so `cd infra && terraform plan` records `cd`; 10 x 64), `hosts` (bare lowercase hostnames from http(s) URLs in Bash commands; 20 x 128), `filesRead` (globs on paths Claude read; also matches files written/edited and auto-loaded `CLAUDE.md`; 10 x 256), `manifestDeps` (objects `{ "file": regex, "pattern": regex }`; 10 entries, manifests over 512 KB skipped). Matching is local; nothing is reported to Anthropic. Suggestions show as a spinner tip, a session-start notification (cwd only) and a pinned entry in the `/plugin` Discover tab; Claude Code never installs automatically. In the terminal nothing shows until an admin lists the marketplace in managed `pluginSuggestionMarketplaces` (and declares its source via `extraKnownMarketplaces` or an allowlist entry). A recognized field over its limit invalidates the whole entry. Shown at most once every three sessions; `spinnerTipsEnabled: false` hides tips. https://code.claude.com/docs/en/plugins/relevance.md

### 1g. Plugins in the Agent SDK (added 2026-11, deepening)

D33. Agent SDK `plugins` option takes a list of `{ type: "local", path: ... }` (`"local"` is the only accepted type). Path is the plugin root (parent of `skills/`, `.claude-plugin/` etc.); relative paths resolve against the `cwd` option; `~` is not expanded; a nonexistent path is skipped silently and the session continues. To use a marketplace plugin, download it first and pass its local path (CLI installs are under `~/.claude/plugins/`). Verify in the `system`/`init` message: `plugins`, `skills` (e.g. `my-plugin:greet`), `slash_commands`; failures appear in `plugin_errors`. Invoke a skill by sending `/plugin-name:skill-name` as the prompt. TypeScript `Query.reloadPlugins()` applies edits and, with `addPlugins` (absolute paths, TypeScript SDK v0.3.301+), adds folders mid-session; Python has no equivalent: send `/reload-plugins` as a prompt. Managed `disableSideloadFlags` also rejects the SDK `plugins` option. https://code.claude.com/docs/en/agent-sdk/plugins.md and https://code.claude.com/docs/en/plugins/org.md

### 1h. Supply-chain review of third-party plugins (added 2026-11, deepening)

D34. Review procedure from the security page: (1) `claude plugin marketplace list` shows the source each marketplace was added from; (2) in a session `/plugin`, select the plugin, read the **Will install** section (commands, agents, skills, hooks, MCP and LSP servers; for remote plugins it may only say `Component summary not available for remote plugin`); (3) read the real source, because the pane shows that a hook exists but not what it runs: `hooks/hooks.json`, `.mcp.json`, every file in `bin/`; (4) clone and run `claude --plugin-dir <plugin directory> plugin details <plugin name>` for a `Component inventory` without starting a session; after install `claude plugin details <name>`. The trust warning text starts "Plugins can run code on your computer, with access to your files and shell." Hooks, monitors, MCP/LSP servers run outside the sandbox with full user permissions; Claude's tool calls (including MCP tools and `bin/` commands via Bash) still follow permission rules. Auto-update can change reviewed files on disk. To remove: `claude plugin uninstall <plugin> --scope ...` (cache stays 14 days; delete `~/.claude/plugins/cache/<marketplace>/<plugin>/` to remove now), and remove the marketplace if the owner is untrusted. Integrity pins: `sha` on git sources, `sha256` on archives; the `claude-community` catalog pins nearly every entry to a commit SHA and Claude Code refuses a different commit. Marketplace tiers: official names, community names (`claude-community`, `claude-plugins-community`, `healthcare`), everything else third-party. https://code.claude.com/docs/en/plugins/security.md

### 1i. Testing a plugin in CI and release practice (added 2026-11, deepening)

D35. `claude plugin validate <path> [--strict] [--json]`: `--strict` treats warnings as errors; `--json` (v2.1.259+) prints one object with `success`, `strict`, `target`, `manifest`, `contents`, `provides`, `advice`, `hosts`. Exit codes: `0` passed (`Validation passed` or `Validation passed with warnings`), `1` failed (error, or warning under `--strict`), `2` validator error (`Unexpected error during validation: <reason>`). Given a directory it validates `.claude-plugin/marketplace.json` if present, else `plugin.json`, else component files; from v2.1.289 both marketplace and plugin when both exist. A marketplace run does not open the skill/agent/command files of plugins in other directories: validate each plugin directory too. It does not check a root `SKILL.md`. An `Advice` block (v2.1.295+) means the README lacks a marketplace install line; it never changes the exit code. https://code.claude.com/docs/en/plugins/cli-reference.md
D36. `claude plugin eval` (v2.1.269+) runs behaviour tests: `evals/<case>/prompt.md` (frontmatter `max_turns`, `timeout_seconds`, `allowed_tools`, etc.; body is the prompt) plus `graders/*.md` (frontmatter `type`). Six grader types: `regex`, `tool_used`, `tool_order`, `file_exists` (free, computed from transcript/files) and `llm`, `baseline` (judge model calls that add cost). No custom-code graders. Each case runs 3 times per arm by default, in a fresh isolated `claude -p` session with only the plugin loaded; scores are `WITH`, `W/OUT` (no-plugin baseline) and `Δ`; a case passes if its with-arm score meets `--threshold` (default 1.0). Every run and judge call is a real model call on your account. `claude plugin eval init` interviews you and writes cases; `claude plugin eval init --bare <name>` writes a blank template (use this in CI). Reference CI command in the Reference code section. Exit codes: 0 pass; 1 failing case, load error, untrusted dir, API error, bad option; 2 partial (cost ceiling hit or credential rejected; `results.json` has `partial: true`); 130 interrupted; 143 terminated. Pin `--model` and `--judge-model` in CI; `--trust-plugin` skips the trust prompt (without it a non-TTY run is refused with exit 1); `--max-cost-usd` caps list-price estimated spend; granting `Bash` requires an OS sandbox (WSL2 on Windows; `bubblewrap` and `socat` on Linux). Results go to `evals/results/<timestamp>/` (`aggregate-result.json`, `report.html`); add `results/` to `.gitignore`. A passing suite says nothing about whether the plugin is safe. https://code.claude.com/docs/en/plugin-evals.md and https://code.claude.com/docs/en/plugins/cli-reference.md
D37. Release practice in the docs: pre-release checklist is choose permanent name, decide version policy, `claude plugin validate --strict ./your-plugin`, local marketplace install, fill metadata plus `README.md`, run `claude plugin eval`. The manifest `version` is "not checked against semver", and the pages read give no semver, changelog or CHANGELOG guidance (see section 8). `claude plugin tag [path]` creates an annotated git tag `<name>--v<version>` after checking `plugin.json` and the marketplace entry agree on version; flags `--push`, `--dry-run`, `-f/--force`, `-m/--message` (`%s` = version), `--remote`; exits 1 if no `version`, tag exists, or working tree dirty. Tag releases when other plugins declare a version range on yours (ranges resolve against `<plugin>--v<version>` tags). If both `plugin.json` and the entry set `version`, `plugin.json` wins and `validate` warns `Entry declares version "x" but <path>/plugin.json says "y". At install time, plugin.json wins`. https://code.claude.com/docs/en/plugins/publish.md and https://code.claude.com/docs/en/plugins/cli-reference.md and https://code.claude.com/docs/en/plugins/marketplace-reference.md

## 2. Setup facts

- Claude Code installed and signed in (taught in 3.1; docs point to https://code.claude.com/docs/en/quickstart.md#step-1-install-claude-code). Source: https://code.claude.com/docs/en/plugins/create.md
- No package install, API key or extra account is needed for local plugins; no cost beyond normal Claude Code use. Directory submission needs a paid claude.ai plan but is out of scope here. https://code.claude.com/docs/en/plugins/publish.md
- Version gates (learner should run `claude --version`): folder of plugins via `--plugin-dir ./plugins` needs v2.1.265+; `CLAUDE_CODE_PLUGIN_DIRS` env var needs v2.1.280+; `claude plugin install <plugin> --marketplace <source>` from the shell needs v2.1.292+, in-session v2.1.275+; MCP checks in validate need v2.1.281+. https://code.claude.com/docs/en/plugins/create.md and https://code.claude.com/docs/en/plugins/install.md
- Hook scripts need `chmod +x`; the 4.4 hooks use `jq` (`brew install jq`) per 4.4 resources. https://code.claude.com/docs/en/plugins/components.md
- On disk: installed plugin copies live under `~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/`; persistent data under `~/.claude/plugins/data/<id>/`. https://code.claude.com/docs/en/plugins/security.md and https://code.claude.com/docs/en/plugins/manifest-reference.md
- Debug logs: `claude --debug` writes `~/.claude/debug/<session-id>.txt` (does not print to terminal). https://code.claude.com/docs/en/plugins/troubleshooting.md
- Clean-up after the exercise: `claude plugin uninstall <plugin>@<marketplace>` then `claude plugin marketplace remove <name>`. https://code.claude.com/docs/en/plugins/install.md

### 2b. Setup facts for the deepening topics (added 2026-11, deepening)

- Version gates seen on the new pages: `claude plugin eval` and `eval init` v2.1.269+; `claude plugin validate --json` v2.1.259+; `claude plugin configure` and `--config` v2.1.285+; `userConfig` `options` v2.1.271+; `engines` v2.1.323+; `metadata.pluginRoot` v2.1.239+; marketplace `ref` as SHA v2.1.324+; `plugin list --json` fields v2.1.268+; Agent SDK `addPlugins` TypeScript v0.3.301+. https://code.claude.com/docs/en/plugins/cli-reference.md, https://code.claude.com/docs/en/plugin-evals.md, https://code.claude.com/docs/en/plugins/manifest-reference.md, https://code.claude.com/docs/en/plugins/marketplace-reference.md, https://code.claude.com/docs/en/agent-sdk/plugins.md
- `claude plugin eval` also needs Git 2.31 or later if git is installed, and the same authentication as normal sessions; it costs real tokens (model calls plus judge calls). In CI export `ANTHROPIC_API_KEY` or provider variables. https://code.claude.com/docs/en/plugin-evals.md
- Environment variables named on the new pages: `CLAUDE_CODE_PLUGIN_SEED_DIR`, `CLAUDE_CODE_PLUGIN_CACHE_DIR`, `CLAUDE_CODE_SYNC_PLUGIN_INSTALL`, `CLAUDE_CODE_PLUGIN_PREFER_HTTPS`, `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE`, `CLAUDE_CODE_PLUGIN_DIRS`, `DISABLE_AUTOUPDATER`, `FORCE_AUTOUPDATE_PLUGINS`, `GH_TOKEN`. https://code.claude.com/docs/en/plugins/org.md, https://code.claude.com/docs/en/plugins/host-marketplace.md, https://code.claude.com/docs/en/plugins/loading.md
- Agent SDK packages: TypeScript `@anthropic-ai/claude-agent-sdk` (`import { query }`), Python `claude_agent_sdk` (`from claude_agent_sdk import query, ClaudeAgentOptions`). Install commands and current versions not shown on the plugins page; see module 6. https://code.claude.com/docs/en/agent-sdk/plugins.md
- No account is needed for local work. Pushing a marketplace to a git host, adding managed settings, or submitting to the directory are out of scope for the learner exercise and need explicit learner approval (see section 7).

## 3. Reference code

### A. Smallest plugin: manifest + one skill. Source: https://code.claude.com/docs/en/plugins/create.md
```bash
mkdir -p my-first-plugin/.claude-plugin
mkdir -p my-first-plugin/skills/hello
```
`my-first-plugin/.claude-plugin/plugin.json`:
```json
{
  "name": "my-first-plugin",
  "description": "A greeting plugin to learn the basics",
  "version": "1.0.0",
  "author": {
    "name": "Your Name"
  }
}
```
`my-first-plugin/skills/hello/SKILL.md`:
```markdown
---
name: hello
description: Greet the user with a friendly message
disable-model-invocation: true
---

Greet the user warmly and ask how you can help them today.
```
Run: `claude plugin validate ./my-first-plugin` then `claude --plugin-dir ./my-first-plugin` and type `/my-first-plugin:hello`.
Unchanged (the two `mkdir` commands are the source's two steps shown together).

### B. Hooks file inside a plugin (converted from settings). Source: https://code.claude.com/docs/en/plugins/create.md
`my-plugin/hooks/hooks.json`:
```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [{ "type": "command", "command": "f=$(jq -r '.tool_input.file_path') && npm run lint:fix -- \"$f\"" }]
      }
    ]
  }
}
```
Unchanged. (Plugin-bundled script form, from https://code.claude.com/docs/en/plugins/components.md: `"command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/format.sh\""`.)

### C. Marketplace file and local install loop. Source: https://code.claude.com/docs/en/plugin-marketplaces
`my-marketplace/.claude-plugin/marketplace.json`:
```json
{
  "name": "my-marketplace",
  "description": "Plugins for my team",
  "owner": {
    "name": "Your Name"
  },
  "plugins": [
    {
      "name": "my-first-plugin",
      "source": "./plugins/my-first-plugin",
      "description": "A greeting plugin to learn the basics"
    }
  ]
}
```
```bash
mkdir -p my-marketplace/.claude-plugin my-marketplace/plugins
cp -r my-first-plugin my-marketplace/plugins/
claude plugin validate ./my-marketplace
claude plugin marketplace add ./my-marketplace
claude plugin install my-first-plugin@my-marketplace
claude plugin list
```
Unchanged (commands from steps 1, 3, 4 and 5 shown in one block; the extra plugin-level validate line was omitted).

### D. Plugin source objects (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/plugins/marketplace-reference.md. Each is one entry in a `marketplace.json` `plugins` array.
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
```json
{
  "name": "formatter",
  "source": {
    "source": "npm",
    "package": "@your-org/formatter",
    "version": "^2.0.0",
    "registry": "https://npm.example.com"
  }
}
```
```json
{
  "name": "formatter",
  "source": {
    "source": "archive",
    "url": "https://artifacts.example.com/formatter-2.0.0.zip",
    "sha256": "6bfa50e3d2e00c052b46abe51fff89346ac803e45771f76dcf6df1ab74cca5e1"
  }
}
```
Unchanged (four snippets from four sections of the page; the `url` and `command` forms are on the same page and omitted here).

### E. Managed settings to require a marketplace and plugins (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/plugins/org.md (delivered via managed settings; the same page says repository-level `extraKnownMarketplaces` and `enabledPlugins` go in that repo's `.claude/settings.json`).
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
Unchanged. Learner adaptation (my own, not on the page as a block): for the committed repo version the lesson can use the same two keys in `.claude/settings.json`, or instead run `claude plugin marketplace add <source> --scope project` (HOST) and `claude plugin install <name>@<marketplace> --scope project`.

### F. Renames map and release channels (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/plugins/host-marketplace.md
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
Unchanged. (Release-channel catalogs `stable-tools` and `latest-tools`, which differ only in `name` and `ref`, are on the same page.)

### G. Bundled MCP server, `userConfig`, and `bin/` (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/plugins/components.md (`.mcp.json`, `bin/hello-plugin`, `userConfig` manifest).
`.mcp.json`:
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
`.claude-plugin/plugin.json` (userConfig fragment):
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
Unchanged (three snippets from the same page). To pass a value from the shell: `claude plugin install <plugin>@<marketplace> --config api_url=https://example.com` (flag form from CLI page; value is a placeholder of mine).

### H. Plugin in the Agent SDK, Python (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/agent-sdk/plugins.md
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
            # Check loaded plugins
            print("Plugins:", message.data.get("plugins"))
            # Plugin skills appear with the plugin name as a prefix
            print("Skills:", message.data.get("skills"))
            # Plugin commands use the same prefix, and skills appear here too
            print("Commands:", message.data.get("slash_commands"))


asyncio.run(main())
```
Changed from the original: removed the three `# Example: ...` comment lines. Nothing else. Not run.

### I. Plugin evals in CI and validate in CI (added 2026-11, deepening)
Source: https://code.claude.com/docs/en/plugin-evals.md (eval command), https://code.claude.com/docs/en/plugins/cli-reference.md (validate command).
```bash
claude plugin eval . \
  --trust-plugin \
  --json results.json \
  --threshold 0.8 \
  --model claude-sonnet-5 \
  --judge-model claude-haiku-4-5 \
  --no-publish \
  --max-cost-usd 20
```
```bash
claude plugin validate ./my-plugin --strict
```
Unchanged. Not run. Model IDs `claude-sonnet-5` and `claude-haiku-4-5` are quoted from the eval page's example; check current IDs before use.

## 4. Versions

Today: 2026-11-26. The plugin docs do not show a single current Claude Code version; only minimum-version gates (see section 2). Latest Claude Code version not verified; learner runs `claude --version`. No SDK or package is required for this topic. Pages: https://code.claude.com/docs/en/plugins/create.md, https://code.claude.com/docs/en/plugins/install.md.

Deepening pass (2026-11-27): the new pages also show only minimum-version gates, no single "current" Claude Code version. Agent SDK plugins page names TypeScript SDK v0.3.301 as the minimum for `addPlugins`; no current SDK version is stated there. The plugin docs now live partly outside `/docs/en/plugins/overview` (the SDK page links `https://code.claude.com/docs/en/plugins/overview.md`, which I did not open). Pages: https://code.claude.com/docs/en/plugins/cli-reference.md, https://code.claude.com/docs/en/agent-sdk/plugins.md.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Create a Claude Code plugin | https://code.claude.com/docs/en/plugins/create.md | First plugin, layout, `--plugin-dir`, convert `.claude/` setup, test and debug | 4.1-4.4 | 30 min | Essential |
| Plugin manifest reference | https://code.claude.com/docs/en/plugins/manifest-reference.md | `plugin.json` fields, path rules, standard layout, path variables | Create page | 25 min (skim) | Essential |
| Add components to a plugin | https://code.claude.com/docs/en/plugins/components.md | Where skills, agents, hooks, MCP go; naming; agent frontmatter limits | Create page | 25 min | Essential |
| Create a marketplace | https://code.claude.com/docs/en/plugin-marketplaces | `marketplace.json`, local add and install loop, validation | Create page | 20 min | Essential |
| Install and manage plugins | https://code.claude.com/docs/en/plugins/install.md | Scopes, install and manage commands, shell vs session | Marketplace page | 20 min | Essential |
| Plugin security and trust | https://code.claude.com/docs/en/plugins/security.md | What a plugin can run, review steps, removal | None | 10 min | Essential |
| Publish and distribute a plugin | https://code.claude.com/docs/en/plugins/publish.md | Versioning, checklist, no-marketplace sharing, rename rules | Create page | 15 min | Optional |
| Troubleshoot plugins | https://code.claude.com/docs/en/plugins/troubleshooting.md | Error messages and fixes | Create page | 15 min | Optional |

(8 rows listed because the topic combines build, package, install and trust; the first four plus SECURITY are the core.)

Added 2026-11-27 (deepening):

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Marketplace reference | https://code.claude.com/docs/en/plugins/marketplace-reference.md | All plugin and marketplace source types, `ref`/`sha`, `strict`, entry fields, validation messages | Create a marketplace page | 30 min | Essential |
| Host and maintain a marketplace | https://code.claude.com/docs/en/plugins/host-marketplace.md | Hosts, private repo access, auto-update, `renames`, release channels, archive limits | Marketplace page | 25 min | Essential |
| Manage plugins for your organization | https://code.claude.com/docs/en/plugins/org.md | `extraKnownMarketplaces`, `enabledPlugins`, allowlist/blocklist, seed dir for CI, update policy | Install page | 25 min | Essential (read only; no admin access needed) |
| Plugin loading reference | https://code.claude.com/docs/en/plugins/loading.md | Settings scopes, on-disk files, versions and updates, name conflicts, Node dependencies | Install page | 25 min | Optional |
| Add components (MCP, LSP, `bin/`, `userConfig`) | https://code.claude.com/docs/en/plugins/components.md | Already listed above; re-read the MCP, LSP, Executables and userConfig sections | Create page | 20 min | Essential |
| Recommend plugins for your org | https://code.claude.com/docs/en/plugins/relevance.md | `relevance` signals and limits, enabling suggestions | Marketplace reference | 10 min | Optional |
| Plugins in the SDK | https://code.claude.com/docs/en/agent-sdk/plugins.md | `plugins` option, init message check, `reloadPlugins`/`addPlugins` | Module 6 SDK basics | 10 min | Optional (pointer to module 6) |
| Test plugins with evals | https://code.claude.com/docs/en/plugin-evals.md | `claude plugin eval`, graders, baseline, CI gating, cost | Working plugin | 30 min | Optional (costs tokens) |
| Plugin commands reference | https://code.claude.com/docs/en/plugins/cli-reference.md | Flags and exit codes for validate, install, update, tag, eval | Install page | 20 min | Optional |

## 6. Maturity

Emerging. Plugins are documented and shipped in official docs with a stable layout (manifest, `skills/`, `agents/`, `hooks/hooks.json`), but the plugin system is changing quickly: the docs were reorganised under `/docs/en/plugins/`, many features carry minimum-version gates (v2.1.265 to v2.1.328 seen), `experimental.*` manifest keys exist, and marketplace and directory rules are still evolving. The underlying components (skills, subagents, hooks) are Established; the packaging and distribution layer is Emerging.

Deepening note (2026-11-27): the pages read in this pass confirm "Emerging". Evidence: many version gates up to v2.1.330 (`commandPrinted` in `--json` output), `experimental.*` manifest keys, `npm` marketplace sources still "not yet implemented", `claude plugin eval` added in v2.1.269, and new features (`renames`, `relevance`, `command` sources, `engines`) appearing within the last versions. `claude plugin eval` is closest to Experimental because it is new and its results come from non-deterministic model runs.

## 7. Team advice, not from the docs

- Notes-for-team item: 4.5 comes before Lab 4, so supply a small starter kit (one skill, one command, two subagents, three hooks, as in the Lab 4 row of TOPICS.md) with a fallback copy if the learner's 4.1-4.4 work is not usable. If lessons 4.1-4.4 exist, reuse their file names.
- Notes-for-team item: install only from the learner's own local files (`./` marketplace or `--plugin-dir`). Do not push, publish or submit to the directory; the learner must approve any such step. Keep the publish route as reading only.
- Use a "fresh repository" for the proof: `mkdir`, `git init`, then `claude plugin install ... --scope local` (or user) there; show `claude plugin list`, `/plugin` Installed tab, `/<plugin>:<skill>`, `@agent-<plugin>:<name>`, and a hook firing in the debug log or a log file.
- Teach the conversion as a checklist: copy, move hooks, rewrite hook script paths to `${CLAUDE_PLUGIN_ROOT}`, validate, `--plugin-dir`, install, then delete the originals so hooks do not run twice (facts 8 and 9).
- Expect two break points: hook scripts referencing `$CLAUDE_PROJECT_DIR/.claude/hooks/...` (wrong after packaging) and subagents that used `permissionMode` or `hooks` frontmatter (ignored in plugins). Good debug-task material.
- Prove the plugin works with a before/after test: in a repo without it the command is missing; after install it appears and the blocking hook refuses a risky command.
- Keep kit names kebab-case and avoid reserved prefixes; pick a name that differs from any existing standalone command to avoid confusion.
- Offer cleanup steps so the learner's global settings are not left with a test marketplace.

Added 2026-11-27 (deepening), all my own judgement:
- Team rollout exercise: have the learner write the committed `.claude/settings.json` snippet (D12/D13 key names) in the fresh repo but not commit or push it without approval. Teach the three-step truth: marketplace registered (needs trust), plugin enabled (settings), plugin installed (each person's `--scope project`). Most "it works on my machine" failures sit between those steps.
- Pin in this order of strength when reviewing third-party code: archive `sha256` or git `sha` on the entry, then marketplace `ref` as full SHA, then version string. A version string alone is a label the author controls.
- Recommend reading the plugin's `hooks/hooks.json`, `.mcp.json` and `bin/` in a clone before any install, then installing at `--scope local` first so it is easy to undo. This is the docs' review steps compressed into a habit.
- Versioning practice the docs do not give: use semver by convention (`MAJOR.MINOR.PATCH`), keep a `CHANGELOG.md` at the plugin root, bump `version` and tag with `claude plugin tag` in the same commit, and treat a renamed skill, removed hook or changed `userConfig` key as a breaking change. Docs only say the string is not checked against semver.
- Keep the 4.5 exercise small and checkable: package, `claude plugin validate --strict`, install in a fresh repo, show `claude plugin details`, break one thing on purpose (hook wrapper key missing, or a skill inside `.claude-plugin/`) and read the error. Optional stretch: write one `evals/` case with a free `tool_used` grader and run with `--ablation none`; warn that every run costs tokens.
- Gate CI cheaply: run `claude plugin validate --strict` on every change (free, fast); run `claude plugin eval` only on release branches or nightly, with `--max-cost-usd`, pinned models and `--ablation none` unless the delta matters.
- A plugin with `bin/` or a stdio MCP server will not reach claude.ai users; say so when the learner decides who the audience is.
- Plugins in the SDK: in module 6, show that the SDK takes a local path only, so a CI job that wants an installed marketplace plugin should install it with `claude plugin install` first and pass the `installPath` from `claude plugin list --json`.

## 8. Could not verify

- Latest Claude Code version number (docs show only minimum-version gates).
- (Updated 2026-11-27) loading.md, cli-reference.md, marketplace-reference.md, plugin-evals.md, agent-sdk/plugins.md and host-marketplace.md are now opened. Still not opened: https://code.claude.com/docs/en/plugins/dependencies.md, .../plugins/create-marketplace.md (content equals the MKT page per earlier note), .../plugins/install.md sections on claude.ai marketplaces, .../plugins/measure.md, .../plugins/cli-hints.md, .../plugins/mods/overview.md, .../plugins/anthropic-marketplaces.md, .../agent-sdk/typescript (for `reloadPlugins`/`addPlugins` details).
- Plugin evals page: only the first ~590 lines (through the eval suite reference intro and `prompt.md` fields) were read; the grader-type options table, `weight`/`arm` details, and troubleshooting were not read. The fetch tool summarises pages, so exact wording on long pages is from its output, not a raw page dump.
- CLI reference: read through `plugin validate` (not `plugin marketplace add/list/update` flag tables or `/plugin` in-session section).
- Audit bullet "Plugin relevance suggestions and the plugin loading reference": the "relevance suggestions" page is the `relevance.md` page; verified. Whether any other feature is meant by "suggestions" (e.g. `cli-hints.md`) was not checked.
- Audit bullet "semver or changelog practice": no official page read gives semver or changelog guidance beyond version-string behaviour and `claude plugin tag`; the semver/CHANGELOG advice is in section 7 only.
- Audit bullet "Plugin testing in CI": the `validate --strict` and `eval` commands are documented; no official ready-made CI workflow file (e.g. GitHub Actions YAML) for plugin tests was found on the pages read.
- Latest versions of `claude-sonnet-5` / `claude-haiku-4-5` model IDs as current were not checked; they are copied from the eval page's example.
- Last ~1,200 characters of the troubleshooting page were not read.
- The exact behavior of `claude plugin install` for a local-path marketplace in a repository where project scope is chosen was not tested (not run).
- Whether the 4.1-4.4 lesson file names match the starter-kit names was not cross-checked (lesson files exist but were not read).
- Nothing in this brief was executed; all commands and outputs are quoted from the docs.
