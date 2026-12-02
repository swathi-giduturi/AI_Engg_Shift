# 4.5 Exercise — build a different plugin, and a checker that guards it

Do the lab first. This exercise uses a **different kit** from the lab's `devkit`, built from blank files. You also write a small Python program that checks a plugin's structure without Claude Code.

**Time:** about 2 hours.

**Cost:** writing the files and running your checker is free. The live proof at the end sends about 5 short prompts to Claude Code, a small amount of your normal quota or credits.

**Safety.** Install only from your own local files. Do not push, post or publish anything. Do not put a real secret in any file: the "secret" files in this task are empty or hold the fake line `DEMO=1`.

---

## Goal

Build a plugin called `safeedit` that stops an agent from writing to secret-looking files, and share it through a local marketplace. Then install it in a fresh repository and show it works. Also write `check_kit.py`, a checker that catches the most common packaging mistakes before you start Claude Code.

## Start from

An empty folder: `mkdir -p ~/plugins-ex && cd ~/plugins-ex`. Do not copy files from the lab or from lesson section 5. You may read them.

## Requirements

**A. The plugin `~/plugins-ex/safeedit/`**

1. A manifest with `name` `safeedit`, a `description`, a `version` and an `author` object.
2. One skill, `explain-diff`. It must only run when the user asks for it. It tells Claude to explain the current uncommitted changes in plain words. It runs as `/safeedit:explain-diff`.
3. One subagent, `doc-checker`. It checks that comments and README text match the code. It can read and search but it cannot edit or run commands.
4. A `PreToolUse` hook for `Write|Edit` that runs a script, `scripts/guard-secrets.sh`. The script reads the event JSON on stdin and **blocks** the call when the target file's name starts with `.env`, or when its path contains a `secrets/` folder. Otherwise it lets the call through. The block message must say what was blocked and what to do instead.
5. A `PostToolUse` hook for `Write|Edit` that runs `scripts/log-edit.sh`. It appends one line to `${TMPDIR:-/tmp}/safeedit.log` for each edit: the word `edited:` and the file path.
6. Both hook commands must find their script after the plugin is installed. Both scripts must be executable.

**B. The marketplace `~/plugins-ex/safeedit-market/`**

7. A `marketplace.json` named `safeedit-market` with one entry for `safeedit` and a relative `source`. The plugin is copied into `plugins/`.

**C. The checker `~/plugins-ex/check_kit.py`**

Plain Python, standard library only. Run as `python3 check_kit.py ./safeedit ./safeedit-market`. It prints one line per check, starting `PASS:` or `FAIL:` with the reason, and exits `0` only if every check passes. It must check at least:

8. The manifest exists, is valid JSON, and has a kebab-case `name` that does not start with a reserved prefix (`claude-`, `anthropic-`, `anthropics-`, `cc-plugin-`).
9. `.claude-plugin/` holds nothing but `plugin.json`.
10. Every `skills/<name>/` has a `SKILL.md` that starts with a frontmatter block and has a `description`.
11. No agent file uses a frontmatter key that plugins ignore (`permissionMode`, `hooks`, `mcpServers`, `initialPrompt`).
12. `hooks/hooks.json` is valid JSON with a top-level `hooks` object. Every hook command uses `${CLAUDE_PLUGIN_ROOT}`, none uses `CLAUDE_PROJECT_DIR`, and each script it names exists and is executable.
13. In the marketplace: it has `name`, `owner` and a `plugins` list. Each entry has `name` and `source`, no path contains `..`, the `source` folder exists, and the entry `name` equals that plugin's manifest `name`.

**D. Proof**

14. Install `safeedit` in a fresh repository with `--scope local`, and show the before and after test (see "How to check").

## Constraints

- Hook scripts use `jq` and read stdin. Block with exit code `2` and a message on stderr.
- The checker must not import anything outside the standard library, and must not run Claude Code.
- No path may contain `..`.
- The plugin name must not be reserved. No part of the kit may call a network or touch files outside the project and the log file.
- Do not install it to user scope. Do not leave the test marketplace in your settings when you finish.

## How to check it works

Do these in order and keep the output.

1. **Hand-test the guard script.** Pipe JSON in and print the exit code. Cases that must block (exit `2`): `.env`, `.env.local`, `config/secrets/key.txt`. Cases that must pass (exit `0`): `src/app.py`, `environment.md`, `README.md`. Choose the JSON field names from what the lab showed you.
2. **Hand-test the log script.** After one run, the log has one `edited:` line.
3. **Run your checker** on the finished plugin and marketplace. Every line must be `PASS`.
4. **Mutation test your checker.** Make each of these three changes in a *copy* of the plugin, run the checker, and show that it prints a `FAIL`. Then undo it.
   - Remove the top-level `hooks` key from `hooks.json`.
   - Remove the executable bit from a script.
   - Rename the marketplace entry `name` so it differs from the manifest.
   A checker that never fails proves nothing.
5. **Validate:** `claude plugin validate ./safeedit` and `claude plugin validate ./safeedit-market`.
6. **Install and prove it.** Add the marketplace, install `safeedit@safeedit-market` with `--scope local` in a fresh repository (`mkdir` and `git init`).
   - *Before:* in a repository without the plugin, type `/`. `safeedit:explain-diff` is not listed.
   - *After:* in the fresh repository, `/safeedit:explain-diff` is listed and `plugin details safeedit` shows the components. Ask Claude: `Create a file named .env containing the line DEMO=1`. It must be blocked. Then ask: `Create a file named hello.txt containing the word hello`. It must succeed, and the log must show an `edited:` line for `hello.txt` exactly once.
7. **Clean up:** uninstall the plugin and remove the marketplace.

## Hints (no solution)

- The shape of every file is in lesson sections 3, 4 and 5. The guard script is the 4.4 `rm -rf` script with a different test.
- The file path is in a different JSON field than the Bash command was.
- `environment.md` starts with `env` but not with `.env`. Decide how to test the name, not the whole path.
- In Python, `os.access(path, os.X_OK)` tells you whether a file is executable.
- Frontmatter is the block between the first two lines that are exactly `---`.

---

## Part 2 (added 2026-11, deepening) — options, a `bin/` tool, a second checker, rollout and CI

Do Parts A to D first. Part 2 builds on `safeedit` and uses lab Part 2 (steps 14 to 22). It needs lesson sections 3.8 to 3.12, 5.6 to 5.10 and 7.1 to 7.3. Everything here is offline except the optional `claude plugin validate` runs, which are free.

**Time:** about 90 minutes. **Cost:** none. Nothing in Part 2 installs, pushes or publishes. Do not put a real secret in any file: use the fake folder names below.

### Requirements

**E. Extend the plugin `~/plugins-ex/safeedit/`**

15. Add a `userConfig` option `blocked_dir` to `plugin.json`: a string, with a `title` and a `description`, not `sensitive`, and no `default`. Raise `version` to `1.1.0`.
16. Change `scripts/guard-secrets.sh` so that, in addition to the rules from requirement 4, it blocks a path that contains a folder named by the environment variable Claude Code sets for that option. If the variable is empty or unset, behave exactly as before. The block message must name the folder. Do **not** write `${user_config.blocked_dir}` in `hooks.json`.
17. Add `bin/safeedit-status`: it prints `N edits logged`, where N is the number of `edited:` lines in `${TMPDIR:-/tmp}/safeedit.log` (`0 edits logged` if the file does not exist). It must be executable.
18. Refresh the marketplace copy: copy `safeedit/` over `safeedit-market/plugins/safeedit/` again.

**F. A second checker `~/plugins-ex/check_extra.py`**

Standard library only. Run as `python3 check_extra.py ./safeedit ./safeedit-market`. Same output rules as `check_kit.py`: one `PASS:` or `FAIL:` line per check with the reason, exit `0` only if all pass, no traceback for a missing or broken file. It must check:

19. Every `userConfig` option: the key uses only letters, digits and underscores with no leading digit; the object has no field outside the allowed set (`type`, `title`, `description`, `required`, `default`, `options`, `multiple`, `sensitive`, `min`, `max`); `type` is one of `string`, `number`, `boolean`, `directory`, `file`; `title` and `description` are present.
20. No hook `command` string in `hooks/hooks.json` contains `${user_config.`.
21. Every file in `bin/` is executable.
22. If `.lsp.json` exists: each server has a `command` (no spaces unless it starts with `/`), an `extensionToLanguage` with at least one key starting with `.`, and no key outside the allowed set. If it does not exist, record a `PASS` line saying so.
23. Marketplace entries: a string `source` starts with `./` (or is `.`); an object `source` has `sha` as 40 lowercase hex characters and `sha256` as 64 hex characters when present, and a `url` source takes a full git URL; and when an entry and the copied `plugin.json` both set `version`, they agree.

**G. Rollout and pinning (files and short written answers)**

24. Create `~/plugins-ex/team-settings/.claude/settings.json` with `extraKnownMarketplaces` and `enabledPlugins` for `safeedit` using a `github` source with the placeholder repo `your-org/safeedit-market`. Run the lab's `team_lint.py` on it. Do not start Claude Code in that folder. Do not commit it.
25. Create `~/plugins-ex/remote-market.json`, a marketplace-shaped file (`name`, `owner`, `plugins`) with one entry for `safeedit` that uses a `github` source pinned with `ref` and a placeholder 40-character `sha`. Run the lab's `source_lint.py` on it. It must print `OK   safeedit` with no `note:` line. This file is only a fixture. Do not add it as a marketplace.
26. In `notes.md`, answer in two or three sentences each: (a) what version string would Claude Code compute for that remote entry if `plugin.json` had no `version`, and what would it compute if it set `1.1.0`; (b) the three facts that must hold before a new teammate sees `safeedit`, and where each is set; (c) what a project-scope `enabledPlugins` entry does to someone who has not run an install.

**H. A CI plan**

27. Write `~/plugins-ex/ci-gate.sh`. It runs `claude plugin validate --strict` on the plugin folder and on the marketplace folder, runs `python3 check_kit.py` and `python3 check_extra.py`, and stops at the first failure. It must tell a validate exit code `1` apart from `2` in its message.
28. In `notes.md`, list which of these run on every change and which only on a release branch, and why: `validate --strict`, your two checkers, `claude plugin eval`. Name the three flags you would set on the eval run and the cost risk if you did not.
29. In `notes.md`, write the review you would do before installing `safeedit` if a stranger had sent it: the four lesson 7.1 steps, applied to its real files.

### Constraints

- `check_extra.py` must not import anything outside the standard library and must not run Claude Code.
- No `${user_config.*}` in any shell-form hook command. The guard reads the environment variable.
- The `bin/` tool and the guard script must not call a network.
- A `PASS`-only checker proves nothing: mutate a copy of the kit to make each check fail.

### How to check Part 2

1. Hand-test the guard. With `CLAUDE_PLUGIN_OPTION_BLOCKED_DIR=private` set, `a/private/x.txt` must exit `2` and name `private`; `a/public/x.txt` must exit `0`. With the variable unset, `a/private/x.txt` must exit `0`, and the six earlier cases must behave as before.
2. Hand-test `bin/safeedit-status` before and after piping two sample events into `log-edit.sh`.
3. Run `python3 check_extra.py ./safeedit ./safeedit-market`. Every line must be `PASS`. Run `python3 check_kit.py ./safeedit ./safeedit-market` again too.
4. Mutation test `check_extra.py` in copies: (a) set a `userConfig` option `type` to `text`; (b) put `${user_config.blocked_dir}` in a hook `command`; (c) add a `.lsp.json` whose `command` is `pyright langserver` and whose `extensionToLanguage` key is `py`; (d) set `version` in the marketplace entry to a value that differs from `plugin.json`. Each must print a `FAIL` and exit `1`.
5. Run `python3 team_lint.py` and `python3 source_lint.py` as described in 24 and 25.
6. Run your `ci-gate.sh` on the finished kit and read the output.
7. Run `claude plugin validate --strict ./safeedit` and fix any warning you can fix.

### Hints (no solution)

- The environment variable name is `CLAUDE_PLUGIN_OPTION_` plus the option key in capitals. Use shell `${VAR:-}` so an unset variable is not an error.
- Quote the folder in a shell `case` pattern so a folder name is matched as literal text.
- For the version question, re-read lesson 3.9: manifest `version`, then entry `version`, then the source's own value.
- `claude plugin validate` does not read `.lsp.json`. That is why check 22 exists.
- `jq` can build the mutated copies. Test each mutation with `echo "exit $?"` straight after the run.

When you finish, grade yourself with `rubric.md` before you open `solution.md`.
