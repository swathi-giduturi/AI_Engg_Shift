# 4.2 Quiz — slash commands

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** What do you type to run the command stored in each file?

- a) `.claude/commands/deploy.md`
- b) `.claude/commands/frontend/component.md`

**2. (easy)** A command body says `Fix GitHub issue $ARGUMENTS following our coding standards.` You type `please run /fix-issue 123`. What happens, and why? What should you have typed, and what would Claude receive then?

**3. (easy)** You type `/my-skill "hello world" second`. What do `$0`, `$1` and `$ARGUMENTS` each contain?

**4. (easy)** True or false: "A file in `.claude/commands/` runs only when I type its name." Explain, and name the frontmatter line that matters.

**5. (medium)** This is the whole body of `.claude/commands/greet.md`:

```markdown
Write a one-line welcome message for a new team member.
```

You type `/greet Asha from the payments team`. What does Claude receive? Is the input lost? What would you change?

**6. (medium)** A command has `allowed-tools: Bash(git status *)`. For each statement, say true or false and correct the false ones.

- a) Claude can run only `git status` commands while this command is in use.
- b) Claude can run `git status` commands without a permission prompt during the turn that invokes the command.
- c) The pre-approval lasts for the rest of the session.

**7. (medium)** A command body contains these two lines:

```markdown
Open reports: !`ls reports`
Today:!`date`
```

On some machines the command aborts and Claude receives nothing. On the machines where it runs, the second line shows the literal text and no date. Explain both and fix both.

**8. (medium)** You edit `.claude/commands/review.md` three times and `/review` keeps behaving the old way, even in a new session. Give the most likely cause and the fix. Then say why adding `name: review-v2` to the command file is not a way out.

**9. (hard)** A teammate's `/deploy` command file has `disable-model-invocation: true` and an `allowed-tools` line. Typing `/deploy staging` works. But Claude Code asks permission for every step, and once Claude began the deploy procedure without anyone typing the command. What single cause explains all of this, how do you confirm it, and why is it more serious than a command that fails outright?

**10. (hard)** An interviewer says: "Commands and skills are the same thing now, so the choice does not matter." Respond. Say what is the same, what is still different, give a rule for choosing, and say which parts of your answer come from the docs and which are team advice.

---
---

## Answers

**1.** a) `/deploy`. b) `/frontend:component`. The file name becomes the command name, and a subfolder path uses `:` where the path has `/`. — Lesson 3.2.

**2.** It is treated as ordinary text, because a command is recognised only at the start of the message. Type `/fix-issue 123`. `$ARGUMENTS` holds everything typed after the command name, so Claude receives "Fix GitHub issue 123 following our coding standards." followed by the rest of the body. Claude never sees the placeholder. (With default settings Claude might still choose to invoke the command from the plain text, but you did not invoke it.) — Lesson 3.1, 3.5, mistake 11.

**3.** `$0` is `hello world`. `$1` is `second`. `$ARGUMENTS` is the full string exactly as typed: `"hello world" second`, with the quote marks. Positions are 0-based, and indexed arguments use shell-style quoting. — Lesson 3.5.

**4.** False. Commands have been merged into skills, and Claude can invoke a command file on its own, without you typing it. To stop that, add `disable-model-invocation: true`. With that line, you can still invoke it, Claude does not load it on its own, and its description is not in Claude's context. — Lesson 3.3, 3.6, mistake 1.

**5.** Claude receives the body, and at the end of the content a line `ARGUMENTS: Asha from the payments team`. The input is not lost, but you did not choose where it goes, and the sentence does not say what the input means. Fix: put a placeholder where the value belongs, for example `Write a one-line welcome message for $ARGUMENTS, a new team member.` Adding an `argument-hint` helps the person typing. — Lesson 3.5, mistake 4.

**6.** a) False. `allowed-tools` "does not restrict which tools are available". It only pre-approves. Claude can still use or ask for other tools under the normal permission rules. To block, use deny rules in your permission settings. b) True. c) False. The grant is for the invoking turn only and clears when you send your next message. — Lesson 3.4, section 4 steps 7 and 8, mistake 7.

**7.** First line: Claude Code runs the injected command before the content is sent. Where there is no `reports` folder, `ls` exits non-zero, and a failed injected command aborts the whole invocation. Fix, with the default `bash` shell: `` !`ls reports || true` ``. Second line: the inline form is recognised only when `!` is at the start of a line or right after whitespace. Here it follows a colon. Fix: add a space, `` Today: !`date` ``. — Lesson 3.7, mistake 8.

**8.** Most likely a skill named `review` exists, in the project or in your personal skills folder. A skill beats a `.claude/commands/` file of the same name, so the skill is what runs and your edits are never read. Fix: rename or delete one of them. A `name` line does not help, because command files do not support `name`. The name always comes from the file path, so you rename the file. (If it had been the same session, a second cause would apply: invoked content is not re-read, so you must invoke the command again after an edit.) — Lesson section 4 step 2, mistakes 5, 6 and 12.

**9.** The YAML frontmatter is malformed. Malformed frontmatter loads the body with empty metadata. So `/deploy` still works, but `allowed-tools` is ignored, which explains the prompts, and `disable-model-invocation` is ignored, which explains Claude starting it. Confirm by running with `--debug` and reading the parse error. It is more serious than an outright failure because it is silent: the file still says the command is locked to a person, so a reviewer believes it, while a side-effect workflow is open to model invocation. — Lesson section 4 step 3, mistake 9.

**10.** A strong answer has four parts.

- *The same:* the docs say custom commands have been merged into skills. A command file supports the same frontmatter except `name` and `paths`. Both can be started with `/name`, and both can be invoked by Claude unless `disable-model-invocation: true` is set. So it is one mechanism in two packages.
- *Still different:* a command is one Markdown file whose name comes from its path. A skill is a folder with `SKILL.md` that can hold supporting files such as scripts and references. A skill wins over a command of the same name. The docs call `.claude/commands/` "the older format".
- *A rule:* command when one file is enough, you type it on purpose, and it is a short prompt with arguments. Skill when it needs supporting files, when Claude should load it from its description, or when it is a longer procedure. For new work, prefer a skill. When a command needs a script, convert it: move `.claude/commands/deploy.md` to `.claude/skills/deploy/SKILL.md`, and you still type `/deploy`.
- *Sources:* the merge, the "older format" wording, the frontmatter difference, precedence and the conversion path are from the docs. The choosing rule and "prefer skills for new work" are team advice.

So the choice matters less than it used to, but it is not nothing: it decides whether supporting files are possible and which format you will have to maintain. — Lesson 3.3, 3.8, section 7.
