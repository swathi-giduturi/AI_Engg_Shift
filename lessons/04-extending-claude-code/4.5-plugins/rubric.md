# 4.5 Rubric — grade your own exercise

Use this on your `safeedit` plugin, `safeedit-market` and `check_kit.py` from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point at the file, line or command output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `python3 check_kit.py ./safeedit ./safeedit-market` prints only `PASS:` lines and exits `0` | Run it, then `echo $?` |
| M2 | `plugin.json` has a kebab-case, non-reserved `name` (`safeedit`) plus `description`, `version` and an `author` object | Read the file |
| M3 | `.claude-plugin/` holds only `plugin.json`; skill, agent, hooks and scripts are at the plugin root | `find safeedit -type f` |
| M4 | The skill is `skills/explain-diff/SKILL.md`, runs only on request (`disable-model-invocation: true`), and is listed as `/safeedit:explain-diff` | Read the file; type `/` in the proof run |
| M5 | The agent has a `tools` limit with no edit or run tool, and uses none of `permissionMode`, `hooks`, `mcpServers`, `initialPrompt` | Read the frontmatter |
| M6 | `hooks/hooks.json` has the top-level `"hooks"` key, a `PreToolUse` group and a `PostToolUse` group, both matching `Write|Edit` | `jq 'has("hooks")'` prints `true` |
| M7 | Every hook command uses a quoted `${CLAUDE_PLUGIN_ROOT}/scripts/...` path, with no `CLAUDE_PROJECT_DIR` | `grep -n CLAUDE_PROJECT_DIR -r safeedit` prints nothing |
| M8 | Both scripts are executable | `ls -l safeedit/scripts` |
| M9 | The guard blocks `.env`, `.env.local` and `config/secrets/key.txt` with exit `2`, and lets `src/app.py`, `environment.md`, `README.md` through with exit `0` | Your six hand-test outputs |
| M10 | The block message goes to stderr, says what was blocked and what to do instead | Read the script |
| M11 | The log script writes one `edited:` line per edit to `${TMPDIR:-/tmp}/safeedit.log` | Hand test, then the live run |
| M12 | The marketplace has `name`, `owner`, `plugins`; the entry name equals the manifest name; `source` is relative, starts with `./` and has no `..` | Read the file; checker |
| M13 | The checker uses the standard library only and has all the checks 8 to 13 from the exercise | Read the imports and the check list |
| M14 | You ran the three mutation tests and each made the checker print a `FAIL` and exit `1` | Pasted output |
| M15 | `claude plugin validate` passes for the plugin and the marketplace | Pasted output |
| M16 | Installed in a fresh repository with `--scope local`; before and after shown; `.env` write blocked; `hello.txt` written; one log line for it | Pasted output |
| M17 | The test marketplace and plugin were removed at the end | `claude plugin list` |
| M18 | No real secret in any file, no push or publish, and no user-scope install | Read your notes and `git status` |

### Must-have items for Part 2 (added 2026-11, deepening)

| # | Item | How to prove it |
|---|---|---|
| M19 | `plugin.json` has a `userConfig` option `blocked_dir` (string, `title`, `description`, no `sensitive`, no `default`) and `version` `1.1.0` | Read the file; `check_extra.py` line 1 |
| M20 | The guard reads `CLAUDE_PLUGIN_OPTION_BLOCKED_DIR` with an unset-safe form. `a/private/x.txt` exits `2` with the variable set to `private` and `0` unset. The six Part A cases still behave as before. No `${user_config.*}` in `hooks.json` | Hand-test outputs; `grep -n "user_config" safeedit/hooks/hooks.json` prints nothing |
| M21 | `bin/safeedit-status` is executable and prints `0 edits logged`, then `2 edits logged` after two events | Hand-test output |
| M22 | The marketplace copy was refreshed after the edits | `diff -r safeedit safeedit-market/plugins/safeedit` prints nothing |
| M23 | `check_extra.py` uses the standard library only, has checks 19 to 23, and all four mutation runs print a `FAIL` and exit `1` | Pasted output |
| M24 | `team_lint.py` and `source_lint.py` ran on your fixtures with the expected `OK` lines, and no real secret or committed settings file exists | Pasted output; `notes.md` |
| M25 | `ci-gate.sh` stops at the first failure, separates validate exit `1` from `2`, and runs both checkers | Read the script; run it |
| M26 | `notes.md` answers 26, 28 and 29 correctly: computed version, the three facts, the free-versus-paid CI split with three flags, and a review of your own files | Compare with `solution.md` |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Guard precision | Tests the file *name* and the folder, not a loose pattern. `environment.md` is not blocked |
| Q2 | Error messages | Every checker `FAIL` line and the block message say what is wrong and what to do next |
| Q3 | Checker robustness | A missing or invalid file gives a `FAIL` line, not a Python traceback |
| Q4 | Checker structure | One small function per rule, one place that records results, a clear exit code |
| Q5 | Skill and agent text | A one-line description that says when to use it, and a body of clear instructions |
| Q6 | Tool limits | The agent gets the least tools it needs |
| Q7 | Review habit | You read `plugin details safeedit` and each script before installing, and wrote one line about what each could do |
| Q8 | Version thinking | You can say what you would do with `version` on the next release |
| Q9 | Hand tests first | The scripts were tested by piping JSON in before any live session |
| Q10 | Notes | You wrote down at least one limit of the kit (for example, writes made through the Bash tool) |

Part 2 quality items (added 2026-11, deepening), same 0 to 2 scale, maximum 8 more:

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Where the option is read | The value comes from the environment variable in a hook script, not from `${user_config.*}` in a shell-form command. You can say why |
| Q12 | Checker honesty | `check_extra.py` states what it cannot know: it repeats the lesson's rules, it assumes the `extensionToLanguage` shape, and it does not replace `validate` or a live session |
| Q13 | Gate design | The CI gate puts free checks first, keeps the paid eval out of every-change runs, and the failure messages tell a plugin problem from a tool problem |
| Q14 | Pinning judgement | You can order the pins (`sha256` or `sha`, then marketplace `ref` as a full SHA, then a version string) and say why a version string alone is weakest |

**Reading your score:** for Parts A to D, 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lab steps that match your zeros before moving on. If you also did Part 2 (maximum 28 in all), aim for 22 or more, with M19 to M26 met.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Is the plugin one unit with one job (guard and log edits), or did you add parts that do not belong?
- Did you put a component in the wrong place (skills in `.claude-plugin/`, hooks in the manifest folder)? The checker should catch this, but did you test it?
- Do the hooks depend on anything outside the plugin folder? Anything that does not go through `${CLAUDE_PLUGIN_ROOT}` breaks after install.
- Is state written inside the plugin folder? The installed copy changes on update. Your log goes to a temp folder, which is fine here. Say where durable state would go (`${CLAUDE_PLUGIN_DATA}`).
- Which of these is a plugin and which should stay standalone? If this kit served only one project, would you package it?
- Is the marketplace copy out of date compared with `safeedit/`? Which of the two is the source of truth?
- What happens if the original files stay in `.claude/` as well as in the plugin? (Hooks run twice.)
- (added 2026-11, deepening) Did you separate three things for the team: marketplace registered, plugin enabled, plugin installed? Which of the three does your settings fixture cover?
- (added) Is the source of each marketplace entry the right type: relative path for a plugin in the marketplace repo, `git-subdir` for a folder of another repo, `github` with `sha` for a plugin you want pinned?
- (added) Would a `bin/` tool or a stdio MCP server in this plugin cut off claude.ai users? Did you decide the audience before adding it?

### Code

- `grep` or `case` patterns that match too much (`*env*`) or too little (only `.env`).
- A guard script that reads the wrong JSON field. A file tool carries a path, not a command.
- Exit codes: `1` instead of `2` for a block. It looks like a block and is not.
- `jq` result not checked: if the field is missing, `jq -r` prints `null`. Does the script cope?
- Checker: parsing frontmatter with a fragile approach; catching every exception with a bare `except:`; printing a traceback for a missing file.
- Checker: a check that can never fail. Your mutation tests are the proof that it can.
- Hook command paths with no quotes around `${CLAUDE_PLUGIN_ROOT}`.
- A script file saved with Windows line endings or without the shebang line.
- (added 2026-11, deepening) `${user_config.KEY}` in a shell-form hook command (rejected), instead of the `CLAUDE_PLUGIN_OPTION_<KEY>` variable.
- (added) A shell `case` pattern with the folder name unquoted, so the option value acts as a wildcard.
- (added) Checker rules that never fail: if you did not run mutation (a) to (d), you do not know that checks 19 to 23 can fail.
- (added) A checker that assumes a file shape the lesson never gave (`extensionToLanguage` as a map). Did you say it is an assumption?
- (added) A CI script that treats every non-zero `validate` exit alike.

### Security

- A plugin runs shell commands with your user rights, outside any sandbox. Did you read every script and the hook file before installing?
- Is the guard only a text match? A file written through the `Bash` tool, a rename, or another tool is not covered. Did you say so?
- Does the log record file paths only, never file contents? Contents could hold secrets.
- Does the log file sit in a place other users can read? `${TMPDIR:-/tmp}` is a learning choice.
- Did you install only from your own local files, with `--scope local`, and clean up?
- Any real key, token or password in any file, prompt, test or log? There must be none.
- (added 2026-11, deepening) Did you keep the committed-settings fixture uncommitted and never start Claude Code in that folder? A placeholder `your-org` repo is still a real address.
- (added) If an option held a token, would it be `sensitive: true`? Would you ever pass it as a command-line `--config` value that lands in shell history?
- (added) Do your remote entries use `sha` or `sha256`? A moving `ref` or an unpinned source changes what installs without your review, and auto-update can change reviewed files on disk.
- (added) Does your `notes.md` review say what the **Will install** pane cannot show, and name the files you would read?
- (added) Did you say that a green `claude plugin eval` does not make a plugin safe?
- Would you install someone else's plugin after only reading its README? What would you check instead?

### Performance

- The skill is manual-only, so its description is not in context on every turn. A model-invocable skill, agent or command adds its name and description to every session. Did you check the `Always-on` figure in `plugin details`?
- Hooks run on every matching tool call. Is yours fast? A script that starts a heavy program on each edit slows every edit.
- The `PreToolUse` guard matches only `Write|Edit`, not every tool. A no-matcher hook runs on every call.
- Is the agent's description short and specific, so the model picks it only when it should?
- Does the checker read each file once and stay free of network calls?
- (added 2026-11, deepening) Does your CI run the free checks on every change and keep `claude plugin eval` (real model calls, three runs per arm by default) for release branches or nightly, with `--max-cost-usd` and pinned `--model` and `--judge-model`?
- (added) Does a plugin with `bin/` or an MCP server add always-on context or startup cost you did not measure? Check `Always-on` in `plugin details`.
- (added) Did you set a `version` and forget to bump it? On a hosted marketplace, users would not see the update.
- (added) Does your guard script do one cheap `jq` call and a `case`, with no extra process per edit?

---

## 4. After grading

1. Fix every must-have gap and re-run the checker.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
