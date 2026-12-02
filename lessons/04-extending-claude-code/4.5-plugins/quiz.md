# 4.5 Quiz — plugins: packaging and sharing extensions

16 questions (the original 10, then 6 added 2026-11, deepening), from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

Questions 11 to 16 were added 2026-11, deepening. They cover marketplace sources, pinning, rollout, MCP names, options and CI. Pass mark for the full set of 16: 13, with questions 11 to 16 answered in full sentences.

---

## Questions

**1. (easy)** What is a plugin, in one sentence? Name two kinds of component it can hold.

**2. (easy)** Which file is the manifest, where does it live, and which field is the only one required?

**3. (easy)** A plugin named `devkit` has `skills/review-notes/SKILL.md`. What do you type to run it? What is the full name of an agent `reviewer` in that plugin?

**4. (easy)** Which of these folders does a skill belong in? Which one is wrong, and what happens if you use it?

- a) `devkit/skills/review-notes/SKILL.md`
- b) `devkit/.claude-plugin/skills/review-notes/SKILL.md`

**5. (medium)** Name the three install scopes, where each is stored, and which one the shell command `claude plugin install` uses if you give no flag.

**6. (medium)** Your standalone hook command was `"$CLAUDE_PROJECT_DIR"/.claude/hooks/check.sh`. You move the script into a plugin's `scripts/` folder. What should the command be, and why does the old path stop working after install?

**7. (medium)** You copy your hooks from `.claude/settings.json` into `hooks/hooks.json` and the plugin does not load them. The file starts with `"PreToolUse": [`. What is wrong, and where would you see the error?

**8. (medium)** After packaging, each tool call writes two log lines instead of one. The skill shows up as both `/review-notes` and `/devkit:review-notes`. Explain both facts, and say what you change.

**9. (hard)** You are asked to install a colleague's plugin. List what it can do on your machine, and the files you read before installing. Why do permission rules not protect you from its hooks?

**10. (hard)** You set `"version": "1.0.0"` in `plugin.json`, edit a skill and publish the change to a marketplace without touching `version`. A user runs `claude plugin update`. What happens, and what are your two options? Add one rule about renaming.

**11. (medium, added 2026-11, deepening)** A plugin lives in the folder `tools/formatter` of a large company monorepo, and a second plugin lives in the same marketplace repo you are editing. Which `source` type do you use for each? Why does `{"source": "url", "url": "your-org/formatter"}` fail?

**12. (medium, added)** An entry uses a `github` source with `ref: "v2.0.0"` and a 40-character `sha`. Someone deletes the `v2.0.0` tag. Does install still work? Which one does Claude Code check out? Name one kind of server where your answer changes. If the plugin sets no `version` anywhere, what version string does Claude Code compute?

**13. (hard, added)** You commit `extraKnownMarketplaces` and `enabledPlugins` to a repo. A new contributor reports that nothing loads and the Errors tab line ends `isn't installed here`. Name the three facts that must all be true, say which one is missing, and give the command that fixes it. How does the contributor opt out of the plugin on their own machine only?

**14. (hard, added)** Your plugin bundles an MCP server `db`. Write the exact tool name of its `query` tool. A teammate's `PreToolUse` hook has the matcher `mcp__plugin_my-plugin_db` and never fires. Why? Which `/mcp` name does the server show, and why must `args` use `${CLAUDE_PLUGIN_ROOT}`?

**15. (hard, added)** You add `userConfig` options `api_url` and `api_token` (sensitive). (a) Where does each value end up? (b) Your shell-form hook command is `check.sh ${user_config.api_url}`. What happens, and what do you use instead? (c) How do you set a value from a script, given that `claude plugin install` never prompts?

**16. (hard, added)** Design the CI for a plugin repo. Which command runs on every change, which on release branches only, what are the three `claude plugin validate` exit codes, and why can a green `claude plugin eval` still be unsafe to install?

---
---

## Answers

**1.** A plugin is a directory of components that Claude Code installs and loads as one unit. Components: skills, subagents, hooks, MCP servers, commands, executables in `bin/`. — Lesson 1 and 3.1.

**2.** `.claude-plugin/plugin.json`, at the plugin root. Only `name` is required. The manifest is even optional: without it the standard layout still loads and the plugin takes its name from the directory. — Lesson 3.2.

**3.** `/devkit:review-notes`. The agent is `devkit:reviewer`. Plugin skills and agents get the plugin name as a prefix. — Lesson 3.4.

**4.** (a) is right. (b) is wrong: only `plugin.json` goes inside `.claude-plugin/`, and components saved there do not load. The plugin loads, no error is shown, and the skill is simply missing. — Lesson 3.3 and mistake 1.

**5.** User (every project on this machine, `~/.claude/settings.json`), project (everyone in the repo, committed `.claude/settings.json`) and local (you, this repo only, `.claude/settings.local.json`). The shell command defaults to **user** scope, so use `--scope local` or `--scope project`. — Lesson 3.7.

**6.** `"\"${CLAUDE_PLUGIN_ROOT}/scripts/check.sh\""`, with the variable quoted. A plugin from a hosted marketplace is copied into the cache, so a path that points into the old project's `.claude/hooks/` folder, or anywhere outside the plugin, points at nothing. In the local loop of this topic the files are read in place, which is why the fresh-repo test does not prove cache safety. `${CLAUDE_PLUGIN_ROOT}` works in both cases: it is the absolute path of the plugin copy that is loaded. — Lesson 3.5 and mistake 4.

**7.** `hooks.json` needs a top-level `"hooks"` key. A file with only the event map fails to load. The error is shown as `Couldn't load hooks from <path>` or `Hook load failed`, for example in the `/plugin` Errors tab. Fix: wrap the content in `{ "hooks": { ... } }` and check that it is valid JSON. — Lesson 4 step 3 and mistake 2.

**8.** Skills and agents do not collide with the standalone copies, because the plugin copy has a prefix. Hooks have no prefix, so the hook in settings and the one in `hooks/hooks.json` both fire. Fix: once the plugin works, delete the originals (the files in `.claude/` and the `hooks` object in `settings.json`). — Lesson 3.4, 4 step 8 and mistake 3.

**9.** A plugin can execute arbitrary code with your user rights. Hooks run as shell commands outside the sandbox. Skills, commands and agents enter context as instructions. `bin/` goes on the Bash tool's PATH. Read `hooks/hooks.json`, every script it names, `.mcp.json`, `bin/`, and run `claude plugin details <name>` for the inventory. Permission rules apply to Claude's tool calls, not to code a plugin runs by itself, so a hook that runs on an event is not stopped by them. — Lesson 7 (security).

**10.** `update` reports that the plugin is already at the latest version (1.0.0), and the user keeps the old copy. Options: bump `version` on every release, or omit `version` (a git-hosted marketplace then uses the commit SHA). Avoid renaming a published plugin. Change the label with `displayName`. If you must rename, add a `renames` entry to `marketplace.json` (host-marketplace page, lesson 5.9), otherwise existing installs break with `Plugin "<name>" not found in marketplace`. — Lesson 7 (versioning) and mistake 11.

**11. (added 2026-11, deepening)** `git-subdir` with `url` and `path: "tools/formatter"` for the monorepo plugin. Over https or SSH Claude Code asks for a partial clone, so the rest of the monorepo is not downloaded. A relative path (`./plugins/...`) for the plugin inside the marketplace repo itself. The `url` type takes a full git URL (`https://`, `http://`, `file://` or `git@`). It does not take `owner/repo` shorthand; only `github` and `git-subdir` accept that. — Lesson 3.8.

**12. (added)** Yes, install still works on most hosts (GitHub, GitLab, Bitbucket), as long as the commit is reachable. When both are set, Claude Code checks out `sha`, and `ref` is the label. AWS CodeCommit (the docs' example) cannot fetch by SHA, so there the `ref` must still exist. With no `version` in the manifest or the entry, a `github` source gets the commit SHA shortened to 12 characters. — Lesson 3.9.

**13. (added)** (1) The marketplace is registered (`extraKnownMarketplaces`, applied only in a trusted folder and ignored silently otherwise). (2) The plugin is enabled (`enabledPlugins`). (3) The plugin is installed. The missing one is the install: `enabledPlugins` installs nothing. The contributor runs `claude plugin install <name>@<marketplace> --scope project`. To opt out locally, set the plugin to `false` in `.claude/settings.local.json`. Local beats project, unless a managed setting overrides it. — Lesson 5.8 and 4.1.

**14. (added)** `mcp__plugin_my-plugin_db__query`. The matcher stops at the server name, so it does not match any tool name; a matcher on the server name alone never fires. Use the full tool name. The `/mcp` view shows `plugin:my-plugin:db`, a different spelling. `${CLAUDE_PLUGIN_ROOT}` is substituted in `command`, `args` and `env` and points at the plugin copy that is loaded, so the path to `server.js` still works after the plugin is copied to the cache. — Lesson 3.11.

**15. (added)** (a) `api_url` is not sensitive, so it is saved under `pluginConfigs` in the user's `settings.json`. `api_token` is `sensitive: true`, so it goes to the platform credential store and the dialog masks the input. (b) Shell-form hook commands reject `${user_config.*}`. Read the environment variable `CLAUDE_PLUGIN_OPTION_API_URL` in the script (exported to hook processes), or use exec-form hook `args`. (c) `claude plugin install <plugin>@<marketplace> --config api_url=https://example.com` (repeatable), or `claude plugin configure <name@marketplace> --values-stdin < values.json` (v2.1.285 or later). Do not put a real token in a file you commit. — Lesson 3.11.

**16. (added)** Every change: `claude plugin validate --strict` (free, local), plus your own checkers. Release branches or nightly: `claude plugin eval`, which makes real model calls and judge calls; pin `--model` and `--judge-model` and set `--max-cost-usd`. Exit codes: `0` passed, `1` failed (an error, or a warning under `--strict`), `2` validator error. A green eval measures behaviour on its cases from non-deterministic runs. It says nothing about whether the plugin's hooks or scripts are safe, so you still read the files. — Lesson 5.10 and 7.3.
