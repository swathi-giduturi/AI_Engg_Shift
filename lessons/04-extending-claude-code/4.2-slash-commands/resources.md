# Resources 4.2 Slash commands

Topic: Add a custom command with arguments and explain when a command is better than a skill. Prerequisite: 4.1 Skills. JD: R2. Researched 2026-11-25.
Note: the TOPICS.md "Notes for the content team" has no note naming 4.2. Pages were read through a fetch tool that summarises; quotes marked as quotes are as returned by it.

Primary source (SRC1): https://code.claude.com/docs/en/slash-commands
Secondary (SRC2): https://code.claude.com/docs/en/commands

## 1. Key facts

1. Custom commands have been merged into skills. Existing `.claude/commands/` files keep working. SRC1
2. A Markdown file in `.claude/commands/` is "the older format and still works". It supports the same frontmatter except `name` and `paths`. SRC1
3. Claude can invoke a command file on its own, without you typing it. To stop that, add `disable-model-invocation: true` to the frontmatter. SRC1
4. To add supporting files such as scripts, convert the command to a skill: move `.claude/commands/deploy.md` to `.claude/skills/deploy/SKILL.md`. The folder name becomes the command, so you still type `/deploy`. SRC1
5. Name from file: `.claude/commands/deploy.md` gives `/deploy`. A subdirectory path uses `:` instead of `/`: `.claude/commands/frontend/component.md` gives `/frontend:component`. SRC1
6. Precedence: a skill beats a `.claude/commands/` file of the same name. Enterprise beats personal, and personal beats project, for skills. SRC1
7. Skill locations: personal `~/.claude/skills/<skill-name>/SKILL.md`; project `.claude/skills/<skill-name>/SKILL.md`; plugin skills appear as `/plugin-name:skill-name`. SRC1
8. All frontmatter fields are optional. Only `description` is recommended so Claude knows when to use it. SRC1
9. Frontmatter fields relevant here, with meaning:
   - `description`: what it does and when to use it; Claude uses it to decide when to apply it.
   - `argument-hint`: autocomplete hint, for example `[issue-number]` or `[filename] [format]`.
   - `arguments`: named positional arguments for `$name` substitution (space-separated string or YAML list).
   - `disable-model-invocation`: `true` stops Claude loading it automatically; default `false`.
   - `user-invocable`: `false` means only Claude can invoke it; default `true`.
   - `allowed-tools`: tools usable without asking permission during the turn that invokes it.
   - `context: fork` / `agent`: run in a forked subagent / which subagent type. SRC1
10. `$ARGUMENTS` holds everything typed after the command name. `/fix-issue 123` makes Claude receive "Fix GitHub issue 123 following our coding standards...". SRC1
11. Positional arguments are 0-based: `$ARGUMENTS[N]` or shorthand `$N`. `$0` is the first argument, `$1` the second. SRC1
12. Named arguments: with `arguments: [issue, branch]`, `$issue` is the first argument and `$branch` the second. SRC1
13. Indexed arguments use shell-style quoting: `/my-skill "hello world" second` makes `$0` = `hello world`, `$1` = `second`. `$ARGUMENTS` always expands to the full string as typed. SRC1
14. If you pass arguments but the content has no placeholder, Claude Code appends `ARGUMENTS: <your input>` to the end of the content. SRC1
14a. Missing arguments (quote): "A named placeholder from the `arguments` frontmatter with no matching argument expands to an empty string." And: "An indexed placeholder with no corresponding argument, such as `$2` when only one argument was passed, stays in the content unchanged." So `$3` with two arguments appears as literal text `$3`. SRC1
14b. Literal dollar sign (quote): "To include a literal `$` before a digit, `ARGUMENTS`, or a declared argument name, such as `$1.00` in prose, escape it with a backslash: `\$1.00`." SRC1
15. Bash injection: `` !`<command>` `` runs the shell command before the content is sent to Claude, and the output replaces the placeholder. Inline form is recognised only when `!` is at line start or right after whitespace. SRC1
16. A failed injected command aborts the whole invocation. With the default `bash` shell, append `|| true` to commands expected to exit non-zero. Carve-out (quote): "With the default `bash` shell, any non-zero exit code counts as a failure. One carveout applies: Claude Code treats exit code 1 from search and comparison commands as a normal result and injects their output. Exit codes of 2 or higher fail even for those commands." SRC1
16a. The "search and comparison commands" link points to the tools-reference Output limits section (https://code.claude.com/docs/en/tools-reference). Opened 2026-11-26: it says exit 1 counts as a valid result only for `grep`, `rg`, `egrep`, `fgrep`, `find`, `diff`, `test`, and `[`, plus `git diff` and `git grep`. Every other command that exits 1 counts as a failure. `ls` is NOT on the list. That section describes the Bash tool; the slash-commands page links to it for injection. Safe always-failing commands for a lab: `ls` on a missing path (exits 1 on macOS, not on the list, so fails), or `cat no-such-file`, or `false`. Note `grep` or `diff` exiting 1 would NOT fail. https://code.claude.com/docs/en/tools-reference
17. `allowed-tools` grants permission for the invoking turn only; it "does not restrict which tools are available". The grant clears when you send your next message. SRC1
18. Who invokes (table): default = you yes, Claude yes, description in context. `disable-model-invocation: true` = you yes, Claude not on its own, description NOT in context. `user-invocable: false` = you no, Claude yes, "Description in context, full skill loads when invoked" (exact table cell). SRC1
19. Docs say use `disable-model-invocation: true` for workflows with side effects or where you control timing, like `/commit`, `/deploy`, `/send-slack-message`. SRC1
20. Invoked content enters the conversation as one message and stays across later turns; the file is not re-read. After auto-compaction, the first 5,000 tokens of each invoked skill are kept, within a combined 25,000-token budget. SRC1
21. Other substitutions: `${CLAUDE_SESSION_ID}`, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_PROJECT_DIR}`, `${CLAUDE_EFFORT}` (`low`, `medium`, `high`, `xhigh`, `max`). SRC1
22. Claude Code watches skill directories and picks up add/edit/remove in the current session. If a new skill does not appear, run `/reload-skills`. (This is stated for skill directories; the page does not say the same for `.claude/commands/`.) SRC1
23. Claude Code refuses a command or `name` containing `<` or `>`, zero-width or control characters, or odd spaces; such a command does not load. Rename the file or folder. SRC1
24. In descriptions, `<` and `>` display as `&lt;` and `&gt;`. Use square brackets or put the placeholder in `argument-hint`. SRC1
25. Quote: "Most built-in commands instead execute fixed logic directly." and "Bundled skills are prompt-based: they give Claude detailed instructions and let it orchestrate the work using its tools." SRC1 only (Bundled skills section). The commands page (SRC2) only describes bundled skills as a prompt handed to Claude.
25a. A command is recognised only at the start of your message and the following text becomes its arguments. SRC2
26. Type `/` to list commands; type letters to filter. Up to six skills can be chained in one message, e.g. `/skill-a /skill-b do XYZ`. SRC2
27. If a skill is not triggering or you want to invoke it directly, use `/skill-name`. Malformed YAML frontmatter loads the body with empty metadata, so `/skill-name` still works; run with `--debug` to see the parse error. SRC1

## 2. Setup facts

- Claude Code must be installed and running in a project (covered in 3.1). Commands are typed inside a session. (Team inference, not stated by SRC2: no extra package needed. See section 7.)
- No env vars needed for this topic (team inference; no page states this). Using a command makes a normal model call, so normal Claude Code usage cost and account apply (from 3.1; not restated on SRC1).
- Create the folder `.claude/commands/` in the project (project scope) and add `name.md`. Personal scope `~/.claude/skills/` is documented for skills; the page text read does not state a personal `~/.claude/commands/` path. See section 8.
- Validate frontmatter parsing: `claude plugin validate .claude/skills` (requires Claude Code v2.1.233 or later). SRC1

## 3. Reference code

Sample A. Command with `$ARGUMENTS` (SRC1):
```yaml
---
name: fix-issue
description: Fix a GitHub issue
disable-model-invocation: true
---

Fix GitHub issue $ARGUMENTS following our coding standards.

1. Read the issue description
2. Understand the requirements
3. Implement the fix
4. Write tests
5. Create a commit
```
Unchanged. (Docs show it as a skill; put in `.claude/commands/fix-issue.md` it works the same, per fact 2, but `name` is not supported in command files, so drop that line when you do.)

Sample B. Positional arguments (SRC1):
```yaml
---
name: migrate-component
description: Migrate a component from one language to another
---

Migrate the $ARGUMENTS[0] component from $ARGUMENTS[1] to $ARGUMENTS[2].
Preserve all existing behavior and tests.
```
Unchanged. Docs: `/migrate-component SearchBar JavaScript TypeScript` fills the three values. Shorthand `Migrate the $0 component from $1 to $2.` is also shown.

Sample C. Pre-approved tools (SRC1):
```yaml
---
name: commit
description: Stage and commit the current changes
disable-model-invocation: true
allowed-tools: Bash(git add *) Bash(git commit *) Bash(git status *)
---
```
Unchanged (frontmatter only; no body shown in the docs).

## 4. Versions

- Claude Code versions named in docs: `claude plugin validate` needs v2.1.233 or later; `/context` Skills row fixed in v2.1.196; `manifest.json` skills bug fixed in v2.1.280. The page does not state a current latest version. Source SRC1, read 2026-11-25.
- No SDK or package to install for this topic.

## 5. Resources

| Title | URL | Covers | Prereqs | Time | Rating |
|---|---|---|---|---|---|
| Extend Claude with skills (custom commands page) | https://code.claude.com/docs/en/slash-commands | Commands merged into skills, frontmatter, arguments, `!` injection, naming, precedence, troubleshooting | 4.1 | 40 min | Essential |
| Commands reference | https://code.claude.com/docs/en/commands | Command recognised only at message start, the `/` menu, chaining up to six skills (the fixed-logic vs prompt-based quote is on the slash-commands page, not here) | 3.1 | 20 min | Essential |
| llms.txt docs index | https://code.claude.com/docs/llms.txt | Index of all Claude Code doc pages (opened 2026-11-26: it lists the Commands page and the CLI reference under "Reference") | none | 5 min | Optional |

## 6. Maturity

Emerging. Slash commands are long-standing, but the docs now say commands are merged into skills and `.claude/commands/` is the "older format", so the recommended path is moving. Frontmatter fields and substitutions have changed across versions (several version notes on the page).

## 7. Team advice, not from the docs

- Slash commands need no extra package or environment variable: this is our inference from the setup, not stated on SRC2.
- Teach the decision rule as: single file, you type it on purpose, short prompt with arguments = command; needs scripts, references or auto-triggering on description = skill. The docs say commands merged into skills, so an honest answer is "same mechanism, different packaging".
- Because of the merge, a command file with no `disable-model-invocation: true` can be run by Claude; learners should set it for anything with side effects.
- Have learners test arguments with a quoted multi-word value, and with no argument, to see the appended `ARGUMENTS:` behaviour.
- Prefer new work in `.claude/skills/<name>/SKILL.md`; use `.claude/commands/` only to show the older format and migration.
- Commit project commands to version control so a team shares them (the docs say this for project skills).

## 8. Could not verify

- Whether a personal `~/.claude/commands/` path is documented: not seen in the text read.
- A dedicated `@` file reference section: the page text read has none (only a mention for synced claude.ai skills). Do not teach `@` in commands from this brief.
- Whether `$ARGUMENTS`/`$N` and `!` injection behave identically in `.claude/commands/` files: fact 2 says same frontmatter; the page does not restate it for body syntax.
- Whether `/reload-skills` also reloads `.claude/commands/` files.
- The commands page (SRC2) output was large and only its intro was read; no per-command list is cited.
- Fetch tool summarised pages; exact wording of quotes may differ slightly from the page.
