# 4.5 Interview questions — plugins and shared extensions

Nine questions (five original, four senior-level questions added 2026-11, deepening) an interviewer may ask for an agent engineering role. They map to JD lines R2 (build custom tools, subagents, skills, slash commands, hooks and MCP servers) and R9 ("Document patterns and mentor engineers on effective agentic development practices"). The fit to R9 is indirect: a shared, versioned plugin is one way to document a pattern so other engineers can reuse it.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my `safeedit` plugin I ..." is stronger than a general statement.

---

## Question 1 — When would you turn a set of Claude Code extensions into a plugin, and when would you not?

**A strong answer contains**

- A plugin bundles skills, subagents, hooks, MCP servers and commands, and Claude Code installs and loads it as one unit.
- Use one to share a setup, install it in many projects, or publish versioned releases.
- Keep files standalone in `.claude/` while they serve one project or only you. Packaging adds a copy to keep in step, a prefix on names and a trust question.
- A concrete example: a team's review skill, reviewer agent and safety hooks, installed by every project instead of copied by hand.
- The maturity point: the components are established, the packaging layer is still changing, so check version gates and the docs.

**A common weak answer**

"Always, because it is cleaner." This ignores the cost (a plugin adds context to every session and needs release care) and the case where one project is the only user. A second weak answer, "a plugin is just a zip", leaves out the manifest, the layout, the namespacing and the install scopes.

---

## Question 2 — Walk me through packaging an existing `.claude/` setup as a plugin.

**A strong answer contains**

- Create the folder and `.claude-plugin/plugin.json` (only `name` is required).
- Copy `skills/`, `commands/` and `agents/` to the plugin root. Only `plugin.json` goes in `.claude-plugin/`.
- Move the `hooks` object from settings into `hooks/hooks.json`, with the top-level `"hooks"` key.
- Rewrite script paths to `${CLAUDE_PLUGIN_ROOT}/scripts/...`, quoted, because once the plugin is hosted and installed from a remote marketplace it is copied to a cache (the local-path loop in the lab reads files in place, so it does not test this). Make scripts executable.
- Validate with `claude plugin validate`, then test for one session with `--plugin-dir`, then `/reload-plugins` after edits.
- Put it in a local marketplace, add it, install with `plugin@marketplace` and an explicit `--scope`.
- Delete the originals, or hooks run twice.
- Prove it: before and after in a fresh repository, with a hook seen to fire.

**A common weak answer**

"Copy the folder and install it." It skips the hooks wrapper, the path rewrite and the duplicate-hook problem, which are the three places the packaging usually breaks. It also offers no proof that the installed copy works.

---

## Question 3 — It worked with `--plugin-dir` but not after install. What do you check?

**A strong answer contains**

- Paths first: a hook path that reaches outside the plugin folder, or one built from `$CLAUDE_PROJECT_DIR`, points at nothing once the plugin is hosted and installed from a remote marketplace, because it is then copied to a cache. A local-path marketplace reads files in place, so such a path may pass locally and still fail for others. Use `${CLAUDE_PLUGIN_ROOT}`.
- Naming: the marketplace entry `name` must equal the manifest `name`, or you get `Plugin "<name>" not found in marketplace`. A `source` folder that does not exist passes validate and fails at install.
- Layout: components inside `.claude-plugin/` do not load, and the Errors tab may be empty.
- The marketplace holds a copy: did you refresh it after editing the source?
- Evidence tools: `/plugin` Errors tab, `claude plugin list`, `claude plugin details`, `claude --debug` and its log file.
- Order: read the exact message, check the layout, check the names, change one thing, repeat the same test.

**A common weak answer**

"Reinstall it and see." It changes nothing that could be wrong. Another weak answer trusts `validate`: validate passing does not prove the hooks load or the paths resolve after install.

---

## Question 4 — What are the security risks of installing a plugin, and how do you manage them?

**A strong answer contains**

- A plugin can run arbitrary code with your user rights. Hooks run as shell commands outside the sandbox.
- Skills, commands and agents are instructions that enter context. A plugin can steer the model, not only run scripts.
- `bin/` goes on the Bash tool PATH.
- Permission rules apply to Claude's tool calls, not to code a plugin runs by itself.
- Controls: read `hooks/hooks.json`, `.mcp.json`, `bin/` and every script before installing; use `claude plugin details` for the inventory; install from sources you control; choose the narrowest scope (`--scope local`); uninstall and remove test marketplaces afterwards.
- For a team: a review step before a plugin is added to a shared marketplace, and a version policy so a change is deliberate.
- An honest limit: this topic installs only your own local files, so it does not test third-party trust.

**A common weak answer**

"Plugins are official so they are safe." Or: "Permissions will stop anything bad." Both miss that hooks run outside the permission system, and that there is no central vetting of a plugin you take from a colleague or a repository.

---

## Question 5 — How would you version and release a plugin that a team depends on?

**A strong answer contains**

- Pick a permanent kebab-case name first. Avoid renaming a published plugin; change the label with `displayName`. If you must rename, add a `renames` entry to `marketplace.json` (host-marketplace page, lesson 5.9), otherwise existing installs break with `Plugin "<name>" not found in marketplace`.
- Decide a version policy. If `version` is set, bump it on each release, because `claude plugin update` says "already at the latest version" if you do not. Or omit it, and a git-hosted marketplace uses the commit SHA.
- Run `claude plugin validate --strict` and test from a local marketplace before releasing.
- Fill in `description`, `author`, `homepage`, `repository` and add a `README.md`.
- State where durable data lives (`${CLAUDE_PLUGIN_DATA}`, not the plugin root, which changes on update).
- Mention cost: each model-invocable skill, agent and command adds to every session, so keep descriptions short and mark manual skills accordingly.
- Say that submitting to a public directory is a separate decision, and that you would approve it yourself first.

**A common weak answer**

"Push to Git and tell people to pull." It has no version policy, no validation, no test from a clean install and no plan for a rename. Another weak answer sets a version and never bumps it, then wonders why users are stuck on the old copy.

---

## Senior-level questions (added 2026-11, deepening)

## Question 6 (added 2026-11, deepening) — Design the rollout of an internal plugin to 200 engineers, including the locked-down CI images.

**A strong answer contains**

- Two layers. Distribution: a git-hosted marketplace with `plugin@marketplace` entries, each remote entry pinned with `sha` (or `sha256` for an archive). Enforcement: managed settings with `extraKnownMarketplaces` and `enabledPlugins`. Managed settings cannot be overridden by users and take effect at the next session.
- Delivery route for those settings: server-managed, MDM, or `managed-settings.json` (plus a `managed-settings.d/` drop-in directory). By default only the first source that delivers a key applies; `managedSourcesBehavior: "merge"` changes that.
- Policy keys by name: `strictKnownMarketplaces` (an allowlist, `[]` blocks all, including the official marketplace), `blockedMarketplaces` (checked first), `disableSideloadFlags` (rejects `--plugin-dir`, the SDK `plugins` option and the rest), `pluginTrustMessage`. A note that an allowlist without `{ "source": "skills-dir" }` stops skills-directory plugins loading.
- Repo-level alternative: `.claude/settings.json` with the same two keys, where `extraKnownMarketplaces` only applies in a trusted folder and `enabledPlugins` alone installs nothing, so each person still runs `claude plugin install ... --scope project`.
- CI images: plugins install in the background in `-p` runs, so set `CLAUDE_CODE_SYNC_PLUGIN_INSTALL=1`. For images that cannot clone, build a seed with `CLAUDE_CODE_PLUGIN_CACHE_DIR`, then set `CLAUDE_CODE_PLUGIN_SEED_DIR` at runtime. The seed is read-only, auto-update is forced off, and seed plugins still need `enabledPlugins`. Verify with the `init` event of `claude -p --output-format stream-json --verbose`.
- Trade-off: strict control against developer freedom. A blocked `--plugin-dir` also blocks plugin authors from testing locally. The answer should say who gets an exception.
- Honest limit: the learner's course work only installs from local files, so this is design knowledge from the docs, not something they have run.

**A common weak answer**

"Email everyone the install command." It has no enforcement, no pin, no plan for updates, and nothing for CI. A second weak answer is "put it in managed settings" with no mention of how the plugin gets pinned, who may add other marketplaces, or what happens in a container with no network.

---

## Question 7 (added 2026-11, deepening) — A plugin from outside your company looks useful. Walk me through your supply-chain review, and tell me what you would pin.

**A strong answer contains**

- The risk, first: a plugin can run arbitrary code with your user rights; hooks, monitors, and MCP and LSP servers run outside the sandbox. Skills and agents are instructions that steer the model.
- The documented procedure in order: `claude plugin marketplace list` to see where the marketplace came from; the **Will install** pane in `/plugin` (and that it shows that a hook exists, not what it runs, and may only say `Component summary not available for remote plugin`); read `hooks/hooks.json`, `.mcp.json` and every file in `bin/` in a clone; `claude --plugin-dir <dir> plugin details <name>` for a component inventory without starting a session.
- Pinning in order of strength: `sha256` on an archive or `sha` on a git source, then the marketplace `ref` as a full commit SHA (v2.1.324 or later), then a version string. A version string is a label the author controls. A plugin entry with a remote source can still update, so the marketplace pin alone is not enough.
- Auto-update can change reviewed files on disk. Off by default for third-party marketplaces; keep it that way for this one.
- Install at `--scope local` first, so it is easy to undo. Removal: `claude plugin uninstall`, and the cache stays 14 days unless you delete the folder; remove the marketplace if you do not trust the owner.
- Awareness of marketplace tiers (official, community, third-party) without treating any tier as proof of safety.
- Admit what review cannot give you: a pinned commit is only as safe as the review you did.

**A common weak answer**

"I read the README and check the star count." Or "permissions will stop it." Permission rules apply to Claude's tool calls, not to code a plugin runs by itself, and a README is the author's own description.

---

## Question 8 (added 2026-11, deepening) — How do you test and gate a plugin in CI, and what does a passing result not tell you?

**A strong answer contains**

- Two tiers by cost. Free and fast on every change: `claude plugin validate --strict` (with `--json` for a machine-readable result), plus your own structural checks. Paid and slower: `claude plugin eval`, on release branches or nightly.
- `validate` exit codes: `0` passed, `1` failed (an error, or a warning under `--strict`), `2` validator error. A good gate treats `1` and `2` differently.
- Limits of `validate`: a marketplace run does not open the components of plugins in other folders, so validate each plugin folder too; it does not read `.lsp.json`; a missing source folder can pass validate and fail at install.
- `eval` facts: behaviour cases (`prompt.md` plus graders), six grader types of which four are free and two (`llm`, `baseline`) call a judge model, three runs per arm by default, scores `WITH`, `W/OUT` and `Δ`, a pass threshold. Pin `--model` and `--judge-model`, set `--max-cost-usd`, use `--trust-plugin` in non-TTY runs, add `results/` to `.gitignore`. Exit `2` means partial (cost ceiling hit or credential rejected).
- Non-determinism: model runs vary, so thresholds below 1.0 and repeated runs are normal, and one red run is a signal to look, not proof.
- What a pass does not tell you: that the plugin is safe. Eval measures behaviour on your cases. Reading the hooks, `bin/` and MCP config is a separate job.
- Honesty about maturity: `eval` is the newest and least settled part of the layer, and no official ready-made CI workflow file was found by the content team.

**A common weak answer**

"Run the eval on every push." This ignores cost (every run and judge call is a real model call) and drift (unpinned models). The other weak answer is "validate passed, so it works": validate checks structure, and it does not run your hooks.

---

## Question 9 (added 2026-11, deepening) — Your private marketplace works on your laptop but installs fail in a teammate's session and in CI. What do you check?

**A strong answer contains**

- Claude Code runs `git` on the user's machine with prompts off. It has no git token of its own and `marketplace.json` has no field for one. So failures are almost always credentials in that environment.
- `owner/repo` always means github.com and probes `ssh -T git@github.com`, then clones over SSH, else HTTPS. `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1` skips the probe. SSH keys must work without a passphrase prompt (for example `ssh-agent`) and the host must be in `known_hosts`.
- HTTPS uses the credential helper, cannot prompt and ignores `GIT_ASKPASS`. On GitHub: `gh auth login` then `gh auth setup-git`. A bare `GITHUB_TOKEN` does not authenticate the background check unless a credential helper reads it. In GitHub Actions, export a token as `GH_TOKEN` and run `gh auth setup-git`; the default workflow token reaches only its own repo.
- CI-specific: the plugin may not be there on turn 1 because installs run in the background; `CLAUDE_CODE_SYNC_PLUGIN_INSTALL=1`.
- A private repo whose background update check cannot authenticate is re-cloned; `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE=1` keeps the old checkout.
- Other checks: a relative-path entry with a marketplace added as a bare `url` cannot resolve; a same-named `--plugin-dir` plugin can hide an installed one (visible only in `--debug`); version not bumped so `update` says "already at the latest version".
- Method: read the exact message, reproduce with the same credentials the failing environment has, change one thing.

**A common weak answer**

"Put a token in `marketplace.json`." There is no such field, and a secret in a committed file is its own incident. Another weak answer is "reinstall it", which changes nothing about the credentials that failed.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own work.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
