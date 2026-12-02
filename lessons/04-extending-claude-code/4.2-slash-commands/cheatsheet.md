# Cheat sheet 4.2 — Slash commands

**What it is:** a custom slash command is a Markdown file in `.claude/commands/` that sends a stored prompt, with arguments, to Claude when you type its name at the start of a message. Maturity: **Emerging** (docs say commands are merged into skills; `.claude/commands/` is "the older format"). Not run by the content team: check the docs page before relying on any detail.

## Key terms

| Term | Meaning |
|---|---|
| Built-in command | Most "execute fixed logic directly". Part of Claude Code, you do not write them. |
| Prompt-based command | Sends a stored prompt to Claude. Bundled skills and your custom commands. |
| Frontmatter | Optional settings block between two `---` lines at the top of the file. |
| Body | The prompt text Claude receives. |
| Placeholder | Marker in the body (`$ARGUMENTS`, `$0`, `$name`) replaced by what you typed. |
| Bash injection | `` !`cmd` `` runs a shell command before the content is sent; output replaces it. |
| `allowed-tools` | Pre-approves tools for the invoking turn only. A grant, not a fence. |
| `disable-model-invocation` | `true` stops Claude loading the command on its own. |

## How it works

1. Type the command at the **start** of the message; text after the name = arguments. Otherwise it is ordinary text.
2. Name lookup: a skill beats a `.claude/commands/` file of the same name.
3. Frontmatter + body are read. Malformed YAML: body loads with empty metadata (settings silently ignored).
4. Each `` !`cmd` `` runs; output pasted in. One failure aborts the whole invocation.
5. `$ARGUMENTS`, `$N`, `$name` are replaced. No placeholder: `ARGUMENTS: <input>` appended.
6. Finished text enters the conversation as one message. Claude never sees placeholders.
7. `allowed-tools` applies this turn only; cleared at your next message. Body stays in context, file is not re-read.

Order of steps 4 and 5 is **unverified** in the docs (lesson section 4: treat as unverified and check it in the lab).

## Syntax and commands

```text
.claude/commands/deploy.md            -> /deploy
.claude/commands/frontend/component.md -> /frontend:component
.claude/skills/deploy/SKILL.md        -> /deploy   (skill form, supports extra files)
```

```yaml
---
description: Fix a GitHub issue
argument-hint: "[issue-number]"
disable-model-invocation: true
---
Fix GitHub issue $ARGUMENTS following our coding standards.
```

```text
$ARGUMENTS            everything typed after the name
$ARGUMENTS[0] / $0    first argument (0-based)
arguments: [issue, branch]  ->  $issue, $branch
\$1.00                literal dollar sign
```

```yaml
allowed-tools: Bash(git add *) Bash(git commit *) Bash(git status *)
```

```text
!`ls bugs || true`    injection; || true stops a non-zero exit aborting the run
```

```text
/my-skill "hello world" second   -> $0 = hello world, $1 = second
claude --debug                   -> shows YAML parse error
claude plugin validate .claude/skills   (v2.1.233 or later)
```

Other frontmatter: `user-invocable: false`, `context: fork`, `agent`. Other values: `${CLAUDE_SESSION_ID}`, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_PROJECT_DIR}`, `${CLAUDE_EFFORT}` (contents not verified).

## Decision rules

- Use **`disable-model-invocation: true`** when the command has side effects or you control timing (`/commit`, `/deploy`, `/send-slack-message`); not for read-only commands you want Claude to load from the description.
- Use a **command** (team advice, not docs) when one file is enough, you type it on purpose, short prompt with arguments; not when it needs scripts or references.
- Use a **skill** when it needs supporting files, should load from its description, or is a longer procedure; prefer it for new work.
- Use **`allowed-tools`** to pre-approve expected steps with narrow patterns like `Bash(git commit *)`; not to restrict (use permission rules).
- Choose the placeholder by need: `$ARGUMENTS` for everything typed, `$N` / `$ARGUMENTS[N]` by position (0-based), `$name` with `arguments: [...]` by name (named form has no full docs sample; verify in the lab).
- Use a **hook** (4.4) when a rule must hold every time; not a command. CLAUDE.md is for standing rules, not task starts.
- Convert command to skill: move `.claude/commands/deploy.md` to `.claude/skills/deploy/SKILL.md`; typed name stays `/deploy`.

## Common mistakes

- Assuming only you can run it → add `disable-model-invocation: true`.
- Counting from 1 (`$1` for first) → `$0` is first.
- Unquoted value with a space → quote it: `"Search Bar"`.
- No placeholder → input lands as `ARGUMENTS: ...` at the end; put the placeholder where it belongs.
- `name:` in a command file → remove it; rename the file instead.
- Skill with same name hides the command → rename or delete one.
- Treating `allowed-tools` as a restriction → it only pre-approves.
- Injected command exits non-zero → append `|| true`; `ls` on a missing path fails.
- Malformed frontmatter (safety line silently ignored) → run `--debug`.
- `<`, `>`, control chars or odd spaces in name → rename; use `[ ]` in descriptions.
- "please run /fix-issue 123" → command must be at message start.

## Numbers and limits

- Auto-compaction keeps the first 5,000 tokens of each invoked skill, within a combined 25,000-token budget (slash-commands page).
- Up to six skills can be chained in one message: `/skill-a /skill-b do XYZ` (commands page).
- `claude plugin validate` needs Claude Code v2.1.233 or later (slash-commands page).
- Exit code 1 is a normal result only for `grep`, `rg`, `egrep`, `fgrep`, `find`, `diff`, `test`, `[`, `git diff`, `git grep`; exit 2 or higher always fails (tools-reference page).
- Missing args: named placeholder becomes empty string; indexed `$3` stays as literal `$3`.

## Limits, alternatives and trade-offs

**Limits**
- Older format; new features are likely described for skills first.
- One file only; no scripts or reference files (convert to a skill).
- No `name` or `paths` field; name comes from the path.
- A same-name skill hides it. Claude can invoke it unless `disable-model-invocation: true`.
- `allowed-tools` pre-approves, it is not a security boundary.
- Edits do not reach a conversation that already invoked it.
- It is a prompt, not a program: the same command can produce different work on different runs.

| Alternative | Trade-off |
|---|---|
| Skill (4.1) | Folder plus `SKILL.md`; supporting files, `name`, loads from description. Direction the docs point. |
| CLAUDE.md (3.3) | Standing rules; not on demand, no arguments. |
| Built-in command | Fixed logic; you cannot write your own. |
| Hook (4.4) | For "must happen every time"; covered in 4.4. |

**Do not use a command when:** it needs scripts or templates (skill); Claude should apply it unasked (skill, team advice); starting new work (skill, team advice); the result must be identical every time.

**Not verified (check in the lab):** example files were never run; whether `$ARGUMENTS`, `$N` and `` !`cmd` `` behave the same in `.claude/commands/` files; whether `~/.claude/commands/` exists; whether edited command files reload in a running session; order of injection vs substitution; contents of `${CLAUDE_...}` values; `@` file references (not taught); docs were read via a summarising tool, so wording may differ.

## Interview one-liners

- **What is a custom command?** A Markdown file in `.claude/commands/`; its name comes from the path. It is a prompt, not fixed logic.
- **Command vs skill?** Same mechanism, different packaging: one file vs a folder with `SKILL.md` and supporting files. Choosing rule is team advice; prefer skills for new work.
- **Review `/deploy` with only `allowed-tools: Bash(*)`?** Claude can start it unasked (add `disable-model-invocation: true`), and `allowed-tools` should list specific patterns, not a whole tool; it pre-approves, it does not restrict.
- **How do arguments go wrong?** 0-based counting, unquoted spaces, missing placeholder, and no check that an argument was given (an empty `$ARGUMENTS` leaves a gap in the prompt).
- **"`/release-notes` stopped working": what could be the cause?** Abort (injected command failed), plain text (not at message start), missing (bad name), settings ignored (bad YAML, use `--debug`), edits ignored (same-name skill, or conversation already invoked it).

## Links

- https://code.claude.com/docs/en/slash-commands — commands merged into skills, frontmatter, arguments, `!` injection, naming, precedence (Essential)
- https://code.claude.com/docs/en/commands — command at message start, the `/` menu, chaining (Essential)
- https://code.claude.com/docs/llms.txt — index of all Claude Code doc pages (Optional)
