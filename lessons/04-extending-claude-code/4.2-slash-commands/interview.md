# 4.2 Interview questions — slash commands

Five questions an interviewer may ask for an agent engineering role. They map to JD line R2 (build custom tools, including slash commands, that connect agents to internal systems).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my bug-report command I ..." is stronger than a general statement.

**A caution for every answer.** This area is **Emerging**. The docs now describe custom commands as merged into skills. Say that you would check the current docs page for any frontmatter detail before relying on it. Interviewers hear that as care, not as weakness.

---

## Question 1 — What is a custom slash command, and what happens between typing one and Claude starting work?

*The interviewer may ask you to draw it.*

**A strong answer contains**

- A custom command is a Markdown file in the project folder `.claude/commands/`. The file name is the command name. A subfolder gives a `:` in the name.
- It is prompt-based: it sends stored text to the model. Built-in commands are different, because they "execute fixed logic directly".
- The flow: the command is recognised only at the start of the message. Claude Code finds the file by name (a skill of the same name wins), reads the frontmatter and body, runs any injected `` !`command` `` and pastes the output in, replaces `$ARGUMENTS`, `$N` and `$name`, and puts the finished text into the conversation as one message.
- Claude never sees the placeholders, only the result.
- `allowed-tools` pre-approves tools for that turn. The grant clears on the next message, and the body stays in context.
- Honesty about what you verified: for example, that you checked the order of injection and substitution yourself in a lab because the docs page does not state it.

**A common weak answer**

"It is a shortcut for a prompt." True, but it stops where the interesting part begins. It says nothing about arguments, about where the file lives, or about the fact that the result is a model call and not fixed logic. The interviewer cannot tell whether you have written one.

---

## Question 2 — When would you write a command and when a skill?

**A strong answer contains**

- The honest starting point: the docs say commands have been merged into skills. It is one mechanism in two packages. A skill can be started with `/name`, and a command file can be invoked by Claude.
- What still differs: a command is a single file with no `name` or `paths` field. A skill is a folder with `SKILL.md` that can hold scripts and reference files. The docs call `.claude/commands/` the older format.
- A choosing rule, labelled as your team's advice and not a docs statement: command for one file, typed on purpose, short prompt with arguments. Skill when it needs supporting files, should load from its description, or is a longer procedure.
- The migration path: move `.claude/commands/deploy.md` to `.claude/skills/deploy/SKILL.md`. The typed name stays the same.
- For new work, prefer the skill format. Know the command format so that you can read and migrate what existing repositories contain.
- What neither is for: a rule that must hold every time belongs in a hook, and standing instructions belong in CLAUDE.md.

**A common weak answer**

"Commands are things the user runs, skills are things the model runs." This was a fair summary once and is now wrong. By default Claude can invoke a command file, and a user can type a skill's name. An engineer who believes it will ship a `/deploy` command that the model can start.

---

## Question 3 — Review this: a teammate adds a `/deploy` command whose only frontmatter is `allowed-tools: Bash(*)`

**A strong answer contains**

- **Who can start it.** With no `disable-model-invocation: true`, Claude can invoke it on its own. The docs recommend that line for workflows with side effects or where you control the timing, and name `/deploy` as an example.
- **What is pre-approved.** `Bash(*)` removes the permission prompt for every shell command during the invoking turn. Narrow it to the specific patterns the workflow needs, in the style of `Bash(git commit *)`.
- **What `allowed-tools` is not.** It is a grant, not a fence. It "does not restrict which tools are available". If the teammate meant "only allow shell", the field does not do that. Restrictions are permission rules.
- **No description.** `description` is the one recommended field. Add it, and an `argument-hint` if the command takes an environment name.
- **Verification.** After editing, confirm with `--debug` that the frontmatter parses, because malformed YAML loads the body with empty metadata and silently drops the safety line.
- A note that a command is a prompt, so the same command can do different work on different runs. For a deployment, the steps that must be exact belong in a script that the command calls.

**A common weak answer**

"`Bash(*)` is too broad, restrict it." This finds one of the problems and misses the larger one, which is that the model can start a deployment unasked. It also often carries the wrong belief that a narrower `allowed-tools` would restrict what Claude can do.

---

## Question 4 — How do arguments work in a command, and how do they go wrong?

**A strong answer contains**

- Three forms: `$ARGUMENTS` for everything typed, `$N` or `$ARGUMENTS[N]` by position, and `$name` when the frontmatter has an `arguments` list.
- Positions are 0-based. `$0` is the first argument.
- Indexed and named values use shell-style quoting, so a value with a space needs quotes. `$ARGUMENTS` is always the full string as typed.
- With no placeholder in the body, Claude Code appends `ARGUMENTS: <input>` at the end.
- Nothing validates arguments. `argument-hint` is only a hint in autocomplete. A missing argument leaves a gap in the prompt.
- What you do about it: make empty values visible, state in the body exactly when to stop and what to show, and include `$ARGUMENTS` so that an unquoted multi-word value can be noticed. Admit that this is an instruction to a model and not enforcement, and put real checks in code.
- A security point: typed arguments go into the prompt unchanged, and you keep them out of injected shell commands.

**A common weak answer**

"You use `$1`, `$2` like in a shell script." This is the off-by-one mistake stated as fact, and it treats the command as a program. It leaves out quoting, the missing-argument case, and the fact that the output is interpreted by a model.

---

## Question 5 — A team says "our `/release-notes` command stopped working". How do you investigate?

**A strong answer contains**

- First ask what "stopped working" means, because the symptoms point to different causes:
  - **Nothing reaches Claude, with an error:** an injected `` !`command` `` exited non-zero, which aborts the whole invocation. Look for a missing `|| true`, or a file or folder that exists only on the author's machine.
  - **It is treated as ordinary text:** the command was not at the start of the message.
  - **It does not appear in the list:** wrong folder, or a name with `<`, `>`, control characters or odd spaces.
  - **It runs, but settings are ignored:** malformed frontmatter. The body loads with empty metadata. Run with `--debug` to see the parse error.
  - **Edits have no effect:** a skill with the same name wins over the command file. Or, inside one conversation, the invoked content is not re-read, so it must be invoked again.
  - **Values land in the wrong places:** counting from 1, or an unquoted value with a space.
- A method, not only a list: reproduce with the exact line the user typed, look at what Claude actually received, and change one thing at a time.
- A reminder that the output of a prompt varies between runs, so "it did something different" is not always a fault in the file.

**A common weak answer**

"I would read the command file and fix the prompt." It assumes the problem is the wording. Most of the failures above happen before the model sees anything: lookup, parsing, injection and substitution. A candidate who goes straight to rewording the prompt has not separated the tool's steps from the model's.
