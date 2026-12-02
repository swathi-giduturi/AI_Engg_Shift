# 4.2 Slash commands

**Outcome:** you can add a custom command with arguments and explain when a command is better than a skill.

**Maturity:** **Emerging**. Slash commands themselves are long-standing. But the docs now say custom commands have been merged into skills, and they call a file in `.claude/commands/` "the older format". So the recommended way to build one is moving, and frontmatter fields and substitutions have changed across Claude Code versions. Check the docs page each time you rely on a detail. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**Cost note:** using a custom command makes a normal model call, so running the lab has a small cost, the same as any Claude Code use (from topic 3.1).

---

## 1. Why this matters

**In the job description**

- **R2** — "Build custom tools, subagents, skills, slash commands, hooks, and MCP ... servers that connect agents to internal systems, APIs, and data sources." A custom command is one of the smallest ways to extend an agent: a saved prompt, with arguments, that you or your team start on purpose.

**In real systems**

Teams repeat the same requests many times: "fix this issue following our standards", "commit these changes", "deploy". Typing the full instructions each time is slow, and each person words them differently. A custom command stores the instructions once in a file. You then type a short name and the values that change. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

Some of these tasks have side effects (they change something outside the conversation, such as a commit or a deployment). For those you want to decide the moment yourself. The docs name `/commit`, `/deploy` and `/send-slack-message` as examples of this kind. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

You will build one command in Lab 4, next to the skill from 4.1.

---

## 2. Prerequisites

You need one earlier topic.

- **4.1 Skills.** You must know what a skill is, where `SKILL.md` lives, what frontmatter is, and how the `description` field makes Claude load a skill at the right time.

4.1 itself depends on 3.3, which depends on 3.2, which depends on 3.1 (Claude Code installed and running in a project). Commands are typed inside a Claude Code session. Team advice, not from the docs: we expect no extra package or environment variable to be needed.

This lesson also mentions **permission prompts**: the questions Claude Code asks before it runs a tool, such as a shell command. A **permission rule** is a saved setting that allows or blocks a tool in advance. The lab assumes only the default permission prompts.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What a slash command is

A **slash command** is something you type at the start of a message in Claude Code, beginning with `/`. Type `/` alone to list the commands you have. Type more letters to filter the list. ([commands](https://code.claude.com/docs/en/commands))

A command is recognised only at the **start** of your message. The text after the command name becomes its **arguments** (the values you pass to it). ([commands](https://code.claude.com/docs/en/commands))

There are two families.

- **Built-in commands**: most of them "execute fixed logic directly". They are part of Claude Code. You do not write them. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- **Prompt-based commands** send a stored prompt to Claude. Bundled skills are prompt-based, and so are the custom commands you write. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

This lesson is about the second family.

### 3.2 A custom command is a Markdown file

A **custom command** is a Markdown file in the project folder `.claude/commands/`. The file name becomes the command name.

- `.claude/commands/deploy.md` gives `/deploy`.
- A file in a subfolder uses `:` where the path has `/`. So `.claude/commands/frontend/component.md` gives `/frontend:component`.

([slash-commands](https://code.claude.com/docs/en/slash-commands))

The file has two parts, the same two parts you saw in `SKILL.md` in 4.1.

- **Frontmatter**: an optional block of settings at the top, between two `---` lines.
- **Body**: the prompt text that Claude receives.

### 3.3 Commands have been merged into skills

This is the most important fact in the lesson. The docs say custom commands have been merged into skills. A file in `.claude/commands/` is "the older format and still works". ([slash-commands](https://code.claude.com/docs/en/slash-commands))

What this means in practice:

- A skill can be started by typing `/skill-name`, just like a command. If a skill is not triggering on its own, or you want to start it directly, you type `/skill-name`. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- A command file supports the same frontmatter as a skill, except two fields: `name` and `paths`. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- **Claude can invoke a command file on its own, without you typing it.** A command is no longer "only runs when I type it" by default. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

So a command and a skill are the same mechanism in two packages. One is a single file. The other is a folder that can hold more files.

### 3.4 Frontmatter fields you need here

All frontmatter fields are optional. Only `description` is recommended, so that Claude knows when to use the command. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

| Field | What it does |
|---|---|
| `description` | Says what the command does and when to use it. Claude uses it to decide when to apply it. |
| `argument-hint` | A hint shown in autocomplete, for example `[issue-number]` or `[filename] [format]`. |
| `arguments` | Names for positional arguments, so the body can use `$name`. A space-separated string or a YAML list. |
| `disable-model-invocation` | `true` stops Claude loading the command by itself. Default is `false`. |
| `user-invocable` | `false` means only Claude can invoke it. Default is `true`. |
| `allowed-tools` | Tools Claude may use without asking permission, during the turn that invokes the command. |
| `context: fork` and `agent` | Run the command in a forked subagent, and say which subagent type. Subagents are topic 4.3. |

Source for the table: [slash-commands](https://code.claude.com/docs/en/slash-commands).

### 3.5 Arguments

A **placeholder** is a marker in the body that Claude Code replaces with what you typed. There are three kinds. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**1. Everything at once: `$ARGUMENTS`.** It holds everything typed after the command name. If the body says `Fix GitHub issue $ARGUMENTS following our coding standards.` and you type `/fix-issue 123`, Claude receives "Fix GitHub issue 123 following our coding standards...".

**2. By position: `$ARGUMENTS[N]` or the shorthand `$N`.** Positions are **0-based**: counting starts at zero. `$0` is the first argument and `$1` is the second.

**3. By name.** If the frontmatter has `arguments: [issue, branch]`, then `$issue` is the first argument and `$branch` is the second.

Two more rules.

- **Quoting.** Indexed arguments use shell-style quoting. `/my-skill "hello world" second` makes `$0` equal `hello world` and `$1` equal `second`. `$ARGUMENTS` always expands to the full string exactly as typed.
- **No placeholder.** If you pass arguments but the body has no placeholder, Claude Code appends `ARGUMENTS: <your input>` to the end of the content. Your input is not lost, but you did not choose where it goes.
- **Missing arguments.** A named placeholder with no matching argument becomes an empty string. An indexed placeholder with no matching argument stays as literal text, so `$3` with only two arguments appears as `$3`. This is expected.
- **Literal dollar sign.** To write a `$` before a digit, `ARGUMENTS` or a declared argument name, escape it with a backslash: `\$1.00`.

([slash-commands](https://code.claude.com/docs/en/slash-commands))

### 3.6 Who is allowed to invoke it

Two frontmatter fields control who can start the command. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

| Frontmatter | You can invoke | Claude can invoke | Description in Claude's context |
|---|---|---|---|
| (default) | Yes | Yes | Yes |
| `disable-model-invocation: true` | Yes | Not on its own | No |
| `user-invocable: false` | No | Yes | Description in context, full skill loads when invoked |

The docs say to use `disable-model-invocation: true` for workflows with side effects, or where you want to control the timing, such as `/commit`, `/deploy` and `/send-slack-message`. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

### 3.7 Running a shell command first

The body can contain `` !`<command>` ``. Claude Code runs that shell command **before** the content is sent to Claude. The command's output replaces the placeholder. This is called **bash injection**. It lets you put fresh facts, such as the current git status, into the prompt. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

Two rules:

- The inline form is recognised only when `!` is at the start of a line or right after whitespace.
- A failed injected command aborts the whole invocation. With the default `bash` shell, append `|| true` to a command that you expect to exit non-zero.
- One carve-out: exit code 1 from search and comparison commands counts as a normal result, and their output is injected. Exit codes of 2 or higher still fail. The tools-reference page lists these as `grep`, `rg`, `egrep`, `fgrep`, `find`, `diff`, `test`, `[`, `git diff` and `git grep`. `ls` is not on the list, so `ls` on a missing path fails. ([tools-reference](https://code.claude.com/docs/en/tools-reference))

([slash-commands](https://code.claude.com/docs/en/slash-commands))

### 3.8 When a command is better than a skill

Because of the merge, the honest answer is "same mechanism, different packaging". The rule below is **our own advice, not a statement from the docs**.

| Choose a command when | Choose a skill when |
|---|---|
| One file is enough. | It needs supporting files, such as scripts or references. |
| You type it on purpose. | Claude should load it by itself, from its description. |
| It is a short prompt with arguments. | It is a longer procedure or body of knowledge. |

One part of this is in the docs: to add supporting files such as scripts, you convert the command to a skill. Move `.claude/commands/deploy.md` to `.claude/skills/deploy/SKILL.md`. The folder name becomes the command, so you still type `/deploy`. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

Also team advice: prefer `.claude/skills/<name>/SKILL.md` for new work, because the docs call `.claude/commands/` the older format. Learn the command format so that you can read, maintain and migrate the command files you will meet in existing repositories.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A["You type: /fix-issue 123"] --> B{"Recognised at the start of the message?"}
    B -- no --> Z["Treated as ordinary text"]
    B -- yes --> C["Find the name: a skill wins over a .claude/commands/ file of the same name"]
    C --> D["Read the file: frontmatter + body"]
    D --> E["Run each !`command` and paste its output into the body"]
    E -- a command fails --> X["Whole invocation aborted"]
    E --> F["Replace $ARGUMENTS, $0, $1, $name. No placeholder: append 'ARGUMENTS: ...'"]
    F --> G["Body enters the conversation as one message"]
    G --> H["Claude works on it. allowed-tools are pre-approved for this turn only"]
    H --> I["Your next message: the allowed-tools grant is cleared; the body stays in context"]
```

The diagram shows bash injection (E) before argument substitution (F). The docs page does not state the order of those two steps. Treat the order as unverified and check it in lab step 12.

### Step by step

1. **You type the command.** It must be at the start of your message. The text after the name is the arguments. ([commands](https://code.claude.com/docs/en/commands))
2. **Claude Code finds the file by name.** If a skill and a `.claude/commands/` file have the same name, the skill wins. Among skills, enterprise beats personal, and personal beats project. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
3. **It reads the frontmatter.** If the YAML is malformed, the body still loads, with empty metadata. So `/name` still works, but your settings are silently ignored. Run with `--debug` to see the parse error. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
4. **It runs any injected shell commands** (order versus step 5 unverified, see lab step 12). Each `` !`<command>` `` is run and its output replaces the placeholder. If one fails, the whole invocation is aborted. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
5. **It substitutes the arguments** (order versus step 4 unverified, see lab step 12). `$ARGUMENTS`, `$N` and `$name` are replaced. With no placeholder, `ARGUMENTS: <your input>` is appended. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
6. **The result enters the conversation as one message.** Claude never sees the placeholders, only the finished text. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
7. **Claude works on the task.** Tools listed in `allowed-tools` can be used without a permission prompt during this turn. The field "does not restrict which tools are available". It only pre-approves. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
8. **You send your next message.** The `allowed-tools` grant clears. The invoked content stays in the conversation across later turns. The file is not re-read, so editing the file does not change what is already in the conversation. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
9. **If the conversation is later auto-compacted** (shortened automatically when it grows long), the first 5,000 tokens of each invoked skill are kept, within a combined budget of 25,000 tokens. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

### The other way in: Claude invokes it

With the default settings, the command's description is in Claude's context, and Claude may decide to load the command itself, as it does with a skill in 4.1. With `disable-model-invocation: true`, the description is not in context and Claude does not load it on its own. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

---

## 5. Small working example

Three small files. The first is the main one.

### Example 1 — a command with `$ARGUMENTS` (learning prototype)

Save as `.claude/commands/fix-issue.md` in your project.

```yaml
---
description: Fix a GitHub issue
argument-hint: "[issue-number]"
disable-model-invocation: true
---

Fix GitHub issue $ARGUMENTS following our coding standards.

1. Read the issue description
2. Understand the requirements
3. Implement the fix
4. Write tests
5. Create a commit
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' `fix-issue` sample. What we changed: the docs show it as a skill with a `name: fix-issue` line. We removed that line, because command files do not support `name`; the file name supplies it. We added `argument-hint`, a documented field, quoted so the square brackets are read as text. Source: [slash-commands](https://code.claude.com/docs/en/slash-commands)

**What each important part does**

- **The file path** gives the command its name. `fix-issue.md` becomes `/fix-issue`. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- **`description`** says what the command does. It is the one recommended field. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- **`argument-hint`** shows `[issue-number]` in autocomplete, so the person typing knows what to pass. It is a hint only. The docs page does not say it validates anything. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- **`disable-model-invocation: true`** is there because step 5 creates a commit, which is a side effect. Without this line, Claude could run the command on its own. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- **`$ARGUMENTS`** is replaced by everything you type after the name. `/fix-issue 123` produces "Fix GitHub issue 123 following our coding standards...". ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- **The numbered list** is ordinary prompt text. It is the "instructions written once" that the whole team now shares.

**Try it:** type `/fix-issue 123`. Then type `/fix-issue` with no argument and see what Claude receives.

### Example 2 — positional arguments (learning prototype)

Save as `.claude/commands/migrate-component.md`.

```yaml
---
description: Migrate a component from one language to another
argument-hint: "[component] [from] [to]"
---

Migrate the $ARGUMENTS[0] component from $ARGUMENTS[1] to $ARGUMENTS[2].
Preserve all existing behavior and tests.
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' `migrate-component` sample. What we changed: removed the `name` line, for the same reason as above, and added `argument-hint`. Source: [slash-commands](https://code.claude.com/docs/en/slash-commands)

**What each important part does**

- `/migrate-component SearchBar JavaScript TypeScript` fills the three values in order. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- `$ARGUMENTS[0]` is the **first** argument, because positions are 0-based. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- The docs also show the shorthand: `Migrate the $0 component from $1 to $2.` It means the same thing. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- To pass a value with a space in it, quote it: `"Search Bar"` is then one argument. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- This command has no `disable-model-invocation` line, so both you and Claude can invoke it. Ask yourself whether that is what you want.

**Named version.** Add `arguments: [component, from, to]` to the frontmatter and the body can read `Migrate the $component component from $from to $to.` This follows the documented rule for named arguments; the docs page has no complete sample of it, so verify it in the lab. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

### Example 3 — pre-approved tools (learning prototype, frontmatter only)

```yaml
---
description: Stage and commit the current changes
disable-model-invocation: true
allowed-tools: Bash(git add *) Bash(git commit *) Bash(git status *)
---
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' `commit` sample, with the `name` line removed. The docs show only the frontmatter and no body, so there is no body here either. You will write one in the lab. Source: [slash-commands](https://code.claude.com/docs/en/slash-commands)

**What each important part does**

- **`allowed-tools`** lists three shell command patterns that Claude may run without a permission prompt, during the turn that invokes this command. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- It is a grant, not a fence. It "does not restrict which tools are available". Claude can still ask to use other tools, under your normal permission prompts and rules (defined in section 2). ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- The grant clears when you send your next message. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**What these prototypes do not do**

- They do not check that an argument was given or that it is sensible. An empty `$ARGUMENTS` produces a prompt with a gap in it.
- They do not use bash injection. If you add it, remember that one failing command aborts the invocation. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- They have no supporting files. A command file cannot carry any; that needs a skill folder. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

---

## 6. Real-world use

**Shared in the repository.** Project commands live in the project's `.claude/` folder. Team advice: commit them to version control so the whole team gets the same commands. The docs say this for project skills.

**Side effects are locked to a person.** Commands that commit, deploy or send messages carry `disable-model-invocation: true`, as the docs recommend for workflows with side effects or where you control the timing. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**Narrow pre-approval.** `allowed-tools` lists specific command patterns, such as `Bash(git commit *)`, not a whole tool. That removes permission prompts for the expected steps only. Remember it does not block anything else; blocking is the job of permission rules (defined in section 2). ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**Fresh facts through injection.** A body can run `` !`<command>` `` to pull in live data before Claude sees the prompt. Commands that may exit non-zero get `|| true`, so they do not abort the invocation. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**Useful built-in values.** The body can also use `${CLAUDE_SESSION_ID}`, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_PROJECT_DIR}` and `${CLAUDE_EFFORT}` (one of `low`, `medium`, `high`, `xhigh`, `max`). We have not verified what each one contains, so read the docs page before using them. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**Grouping by subfolder.** Larger repositories group commands in subfolders, which gives names like `/frontend:component`. Plugin skills appear in a similar form, `/plugin-name:skill-name`. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**Chaining.** Up to six skills can be chained in one message, for example `/skill-a /skill-b do XYZ`. ([commands](https://code.claude.com/docs/en/commands))

**Migration as the command grows.** When a command needs a script or a reference file, it is moved to `.claude/skills/<name>/SKILL.md`. The typed name stays the same. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**Checking the frontmatter.** `claude plugin validate .claude/skills` checks that frontmatter parses. It needs Claude Code v2.1.233 or later. The documented path is the skills folder; the docs page does not say it covers `.claude/commands/`. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**Cost.** Each use is a normal model call. The body also stays in the conversation for later turns, so a long body costs context on every turn after it is invoked. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **It is the older format.** The docs say so. Expect new features to be described for skills first. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- **One file only.** No scripts or reference files beside it. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- **No `name` and no `paths` field.** The name always comes from the file path. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- **A skill with the same name hides it.** ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- **Not private to you by default.** Claude can invoke it unless you set `disable-model-invocation: true`. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- **`allowed-tools` is not a security boundary.** It pre-approves; it does not restrict. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- **Edits do not reach a running conversation.** Invoked content is not re-read. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- **It is a prompt, not a program.** A custom command sends text to a model. Built-in commands "execute fixed logic directly"; yours does not. The same command can produce different work on different runs. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- **Names are restricted.** Claude Code refuses a command name containing `<` or `>`, zero-width or control characters, or odd spaces. Such a command does not load. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**Alternatives**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| A skill (4.1) | A folder with supporting files, a `name` field, and loading from its description. Still startable with `/name`. ([slash-commands](https://code.claude.com/docs/en/slash-commands)) | A folder and a `SKILL.md` instead of one file. This is the direction the docs point. |
| CLAUDE.md (3.3) | Instructions that apply to every session without being invoked. | Not on demand, and takes no arguments. Use it for standing rules, not for a task you start. |
| A built-in command | Fixed logic that runs directly. ([slash-commands](https://code.claude.com/docs/en/slash-commands)) | You cannot write your own. |
| A hook (4.4) | A check or action that must happen every time. | Covered in 4.4. Named here only so you know a command is not the tool for "always". |

**When not to use a command**

- When the task needs scripts, templates or reference files. Use a skill. ([slash-commands](https://code.claude.com/docs/en/slash-commands))
- When Claude should apply the instructions without being asked. Use a skill with a good description (team advice).
- When you are starting new work and have no reason to prefer one file. Use `.claude/skills/<name>/SKILL.md` (team advice, following the docs' "older format" wording).
- When the result must be exactly the same every time. A prompt cannot promise that.

---

## 8. Common mistakes

**1. Assuming only you can run the command**

- *How to spot it:* Claude starts a commit or deploy workflow you did not type. The file has no `disable-model-invocation` line.
- *How to fix it:* add `disable-model-invocation: true` to any command with side effects. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**2. Counting arguments from 1**

- *How to spot it:* every value lands one place too late, and the first argument is missing from the prompt. The body uses `$1` for the first value.
- *How to fix it:* positions are 0-based. `$0` is the first argument. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**3. Not quoting a value that contains a space**

- *How to spot it:* `/migrate-component Search Bar JavaScript TypeScript` puts `Search` in `$0` and `Bar` in `$1`.
- *How to fix it:* quote it: `"Search Bar"`. Indexed arguments use shell-style quoting. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**4. Forgetting the placeholder**

- *How to spot it:* your input shows up as a line `ARGUMENTS: ...` at the end of the content, not inside the sentence where you wanted it.
- *How to fix it:* put `$ARGUMENTS`, `$N` or `$name` in the body where the value belongs. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**5. A `name` line in a command file**

- *How to spot it:* a file in `.claude/commands/` whose frontmatter has `name:`, often copied from a skill sample.
- *How to fix it:* remove the line. Command files do not support `name`; rename the file to change the command. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**6. A skill and a command with the same name**

- *How to spot it:* you edit the command file and nothing changes, because the skill of the same name is the one that runs.
- *How to fix it:* rename or delete one of them. A skill beats a `.claude/commands/` file of the same name. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**7. Treating `allowed-tools` as a restriction**

- *How to spot it:* you expect Claude to be limited to the listed tools, and it uses or asks for others.
- *How to fix it:* use `allowed-tools` only to pre-approve. Use permission rules (defined in section 2) to block. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**8. An injected shell command that exits non-zero**

- *How to spot it:* the whole invocation aborts and Claude never receives the prompt.
- *How to fix it:* with the default `bash` shell, append `|| true` to commands that are expected to exit non-zero. Exit code 1 from `grep`, `find`, `diff` and similar search and comparison commands does not abort; exit codes of 2 or higher do. Also check that `!` is at the start of the line or right after whitespace. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**9. Malformed frontmatter**

- *How to spot it:* `/name` works, but settings such as `disable-model-invocation` or `allowed-tools` seem to be ignored. The body loaded with empty metadata.
- *How to fix it:* run with `--debug` to see the parse error, then fix the YAML. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**10. Bad characters in the name or description**

- *How to spot it:* the command does not appear at all, or its description shows `&lt;` and `&gt;`.
- *How to fix it:* rename the file or folder so it has no `<`, `>`, control characters or odd spaces. In descriptions, use square brackets or put the placeholder in `argument-hint`. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

**11. Putting the command in the middle of a sentence**

- *How to spot it:* you type "please run /fix-issue 123" and it is treated as ordinary text.
- *How to fix it:* put the command at the start of the message. ([commands](https://code.claude.com/docs/en/commands))

**12. Expecting an edit to change a conversation that already invoked the command**

- *How to spot it:* you change the file, and Claude keeps following the old text.
- *How to fix it:* invoke the command again. Invoked content is not re-read. ([slash-commands](https://code.claude.com/docs/en/slash-commands))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. You type `/migrate-component "Search Bar" JavaScript TypeScript`. Describe each thing that happens between pressing Enter and Claude starting work. Say what `$0`, `$1`, `$2` and `$ARGUMENTS` each contain, and what Claude would receive if the body had no placeholder at all.
2. The docs say commands have been merged into skills. So what is still different between `.claude/commands/deploy.md` and `.claude/skills/deploy/SKILL.md`? Give your own rule for when a command is the better choice, and name one sign that it is time to convert a command to a skill.
3. A teammate writes a `/deploy` command with `allowed-tools: Bash(*)` and no other frontmatter. Name two things that are wrong or risky about it, say which frontmatter line fixes the first, and explain what `allowed-tools` does and does not do.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Extend Claude with skills (custom commands page) — https://code.claude.com/docs/en/slash-commands
- Commands reference — https://code.claude.com/docs/en/commands (only the intro of this page was read)
- Tools reference, Output limits section — https://code.claude.com/docs/en/tools-reference

**Not verified — check in the lab before relying on it**

- The example files were adapted from the docs and have not been run.
- Whether `$ARGUMENTS`, `$N` and `` !`<command>` `` behave identically in `.claude/commands/` files. The docs say command files support the same frontmatter; the page does not restate this for body syntax. The docs samples are shown as skills.
- Whether a personal `~/.claude/commands/` folder exists. The docs show personal scope only for skills (`~/.claude/skills/<skill-name>/SKILL.md`). This lesson teaches the project folder only.
- Whether new or edited `.claude/commands/` files are picked up in a running session, and whether `/reload-skills` reloads them. The docs state both only for skill directories.
- The order of bash injection and argument substitution, as drawn in section 4.
- What each `${CLAUDE_...}` substitution contains.
- Referring to files with `@` inside a command. We found no section on it, so this lesson does not teach it.
- The docs pages were read through a tool that summarises, so quoted wording may differ slightly from the page.
