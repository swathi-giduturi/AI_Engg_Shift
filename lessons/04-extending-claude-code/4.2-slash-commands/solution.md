Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 4.2 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your files can look different and still be right. What matters is that they pass the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the bug-report command kit

### A.1 Reference `.claude/commands/qa/bug.md`

```markdown
---
description: File a new bug report in the bugs folder. Started by a person only.
argument-hint: '[severity] [component] "[summary in quotes]"'
arguments: [severity, component, summary]
disable-model-invocation: true
allowed-tools: Bash(python3 tools/check_bug.py *)
---

File one new bug report. Follow the steps in order.

Values typed by the person:
- Severity: [$severity]
- Component: [$component]
- Summary: [$summary]
- Full input exactly as typed: [$ARGUMENTS]

Files already in the bugs folder:
!`ls bugs || true`

Step 1. Check the input. Stop, create no file, and show the correct form if any of these is true:
- a value between the square brackets above is empty, or still shows a dollar-sign placeholder;
- the severity is not exactly low, medium or high;
- the full input holds more than three values. This means the summary was typed without quotes.

The correct form is: /qa:bug [low|medium|high] [component] "[summary in quotes]"

Step 2. Choose the ID. Take the highest BUG number in the file list above and add 1, written with three digits. If the list is empty or shows an error, use BUG-001.

Step 3. Create exactly one new file, bugs/BUG-NNN.md, with these five lines and nothing else:

    # BUG-NNN
    Severity: the severity
    Component: the component in lowercase
    Status: open
    Summary: the summary, word for word

Do not change or delete any existing file.

Step 4. Run once: python3 tools/check_bug.py bugs/BUG-NNN.md
Report the line it prints. If it prints FAIL, correct the new file and run it once more.
```

### A.2 Reference `.claude/commands/qa/summary.md`

```markdown
---
description: Summarises the bug reports in the bugs folder, for all components or for one. Use when the user asks which bugs are open, how many bugs there are, or what is wrong with a component such as cart or search.
argument-hint: "[component, optional]"
---

Summarise the bug reports in the bugs folder. This is read only. Do not create, edit or delete any file.

Component filter: [$ARGUMENTS]

- If nothing is between the square brackets, include every bug report.
- Otherwise include only the reports whose Component line equals the filter, ignoring upper and lower case.

Reply with a table with the columns ID, Severity, Component and Summary, ordered by ID.
After the table, write one line: Total: N
If no report matches, write only: Total: 0
```

### A.3 Reasoning for each decision

**Why the files sit in a `qa/` subfolder.** A subfolder path uses `:` where the path has `/`, so `qa/bug.md` gives `/qa:bug`. Grouping keeps the two commands together in the list when you type `/qa`, and leaves the short name `/bug` free.

**Why there is no `name` line.** Command files support the same frontmatter as a skill except `name` and `paths`. The file path supplies the name. To rename the command you rename the file.

**Why `/qa:bug` has `disable-model-invocation: true`.** It writes a file, which is a side effect, and the person should decide the moment. Without this line Claude can invoke a command file on its own. The docs recommend the line for exactly this kind of workflow. A second effect: the description leaves Claude's context, so it costs nothing while unused.

**Why `/qa:summary` does not have it.** It only reads. Letting Claude load it from the description is useful: someone asks "which bugs are open for cart?" and gets the team's standard table. This is a decision, not a default left in by accident. Say so in `DECISIONS.md`.

**Why the summary description is long.** It is the only part Claude sees before the command is invoked (4.1, progressive disclosure). It says what the command does and when to use it, in the third person, with words a user would say: "bugs", "open", "how many", "component". The bug description can be short, because Claude never sees it.

**Why named arguments.** `$severity` is easier to read and review than `$0`. Named arguments are still positional: with `arguments: [severity, component, summary]`, the first typed value is `$severity`. The three names share no prefix with each other, which avoids any doubt about where one name ends.

**Why `$ARGUMENTS` is in the bug body as well.** Indexed and named values use shell-style quoting. An unquoted `Filter resets on reload` becomes four separate values, and `$summary` would hold only `Filter`. `$ARGUMENTS` always expands to the full string as typed, so Claude can see that more than three values arrived and stop. Without this line, check 2d produces a report with a cut-off summary and no warning.

**Why the values are wrapped in square brackets.** An empty value is then visible as `[]`. Without brackets, an empty value is a gap that is easy to miss, as you saw in lab step 3. The step 1 wording also covers a placeholder that was left unreplaced. The docs say a named placeholder with no matching argument expands to an empty string, so a missing value shows as `[]`. The docs also say an indexed placeholder such as `$2` with no matching argument stays as literal text. The step 1 wording covers both cases, which matters if someone later switches this body to indexed placeholders.

**Why the validation is written as prompt text.** A command file has no way to validate input. `argument-hint` is a hint only. The one place you can put a rule is the body. Be honest about what that gives you: an instruction to a model, which is followed consistently when it is specific, but is not enforced. The enforced check here is `check_bug.py`, which is real code and runs after the file is written.

**Why `` !`ls bugs || true` ``.** Injection gives Claude the current file list before it starts, so it does not have to spend a tool call finding the next number. `ls` on a missing folder exits non-zero (1 on macOS), and `ls` is not one of the search and comparison commands whose exit code 1 the docs treat as a normal result, so the failed injected command aborts the whole invocation. `|| true` prevents that. The `!` is at the start of a line, where the inline form is recognised.

**Why no placeholder inside the injected command.** The docs page does not state the order of injection and argument substitution. If substitution comes first, text typed after the command name would reach a shell. Keeping typed values out of `` !`...` `` avoids the question.

**Why `allowed-tools: Bash(python3 tools/check_bug.py *)` and nothing wider.** It removes the permission prompt for the one expected command, during the invoking turn only. It follows the pattern form of the docs' `commit` sample. It is not a fence: Claude can still ask to use other tools under the normal permission rules, and writing the bug file itself goes through those rules as usual. Depending on which permissions you have already granted, you may see a default permission prompt for the file write. That is correct behaviour.

**Why `/qa:summary` has no `allowed-tools`.** It needs nothing pre-approved. Adding a grant "to be safe" would be the wrong way round: the field only ever widens what runs without a prompt.

**Why the argument hint uses single quotes outside.** The hint contains double quotes and square brackets. Wrapping the whole value in single quotes keeps it one plain YAML string. Malformed frontmatter would load the body with empty metadata, which would silently remove `disable-model-invocation`. That is the reason for check 2i with `--debug`.

**Limits of this answer. Say them, even if you do not fix them.**

- The same command can produce different work on different runs. It is a prompt, not a program.
- Two people filing a bug at the same moment could both pick the same number.
- `disable-model-invocation` stops Claude loading the command. It does not stop Claude writing to `bugs/` with its ordinary tools.
- `check_bug.py` lives in the project, not with the command. A single command file cannot carry it.

### A.4 Reference `DECISIONS.md`

1. **Who can invoke.**
   - `/qa:bug`: a person only. `disable-model-invocation: true`. It creates a file, and I want to control when.
   - `/qa:summary`: a person or Claude. No `disable-model-invocation` line, and no `user-invocable: false`. It only reads, and it is useful when someone asks about bugs in plain words.
2. **`allowed-tools`.** It lets Claude run the `check_bug.py` command without a permission prompt during the turn that invokes `/qa:bug`. It does not restrict Claude to that tool, and the grant is gone at my next message.
3. **Sign to convert.** The command depends on `tools/check_bug.py`. As soon as I want that script, or a report template, to travel with the command, one file is not enough. The conversion is to move `.claude/commands/qa/bug.md` to `.claude/skills/<name>/SKILL.md` and put the supporting files in that folder. The folder name becomes the command. (The lesson shows this only for a top-level name such as `deploy`. It does not say how a `qa:` prefix carries over to a skill, so I would check the docs before converting.)
4. **Cases.**
   - a) **Skill.** It needs supporting files. A command file cannot hold any.
   - b) **Command**, or a one-file skill. One file is enough, I type it on purpose, and it is a short prompt with an argument. Because the docs call `.claude/commands/` the older format, choosing a skill for new work is also a good answer. What matters is the reason.
   - c) **Skill.** Claude should load it by itself from its description, and it is a body of knowledge rather than a short prompt. (A command with a good description could also be model-invoked after the merge. A skill is the packaging the docs point to.)
   - d) **Neither.** A command or a skill runs when it is invoked. A rule that must hold every time belongs in a hook (4.4). CLAUDE.md gives standing instructions, but instructions are not enforced.

The honest overall answer: a command and a skill are the same mechanism in two packages. The command-versus-skill rule is team advice, not a docs statement.

---

## Part B — Debug task: the announce command

### B.1 The three faults

**Fault 1 — the injected command exits non-zero (common mistake 8).**

- Line: `` !`ls drafts` ``
- Cause: Claude Code runs the injected command before the content is sent. On a fresh copy there is no `drafts/` folder, so `ls` exits non-zero (1 on macOS). `ls` is not on the docs' list of search and comparison commands whose exit code 1 counts as a normal result, so it fails. A failed injected command aborts the whole invocation, so Claude never receives the prompt. The author has the folder, so it works for them.
- Fix:

  ```markdown
  !`ls drafts || true`
  ```

- Why this fix: the docs say to append `|| true`, with the default `bash` shell, to commands expected to exit non-zero. Creating the folder would fix one machine and leave the fault in the file.

**Fault 2 — arguments counted from 1 (common mistake 2).**

- Lines: `...for the $1 channel, addressed to $2.` and `The message to announce is: $3`
- Cause: positions are 0-based. `$0` is the first argument. With the example line, `$1` is `engineers`, `$2` is `Build 42 is ready for testing`, and `$3` does not exist. So the channel becomes `engineers`, the audience becomes the message, and the message is empty. That explains the file name `engineers-1.txt` and the opening `To Build 42 is ready for testing:`.
- Fix:

  ```markdown
  Write an announcement for the $0 channel, addressed to $1.
  The message to announce is: $2
  ```

- Also acceptable: add `arguments: [channel, audience, message]` to the frontmatter and use `$channel`, `$audience` and `$message`. This is easier to review. It is a larger change than the task asked for.

**Fault 3 — malformed frontmatter (common mistake 9).**

- Line: `argument-hint: "[channel] [audience] [message]`
- Cause: the closing double quote is missing, so the YAML does not parse. Malformed frontmatter loads the body with empty metadata. The command still runs, which is why it looks fine. But every setting is ignored: no hint in the list, no `allowed-tools` grant (so the permission prompt appears), and no `disable-model-invocation` (so Claude may start the workflow by itself). Three symptoms, one cause.
- Fix:

  ```yaml
  argument-hint: "[channel] [audience] [message]"
  ```

- How to find it without guessing: start the session with `claude --debug` and read the parse error.

### B.2 The fixed file

```markdown
---
description: Write a team announcement and post it to a channel
argument-hint: "[channel] [audience] [message]"
disable-model-invocation: true
allowed-tools: Bash(python3 tools/post.py *)
---

Earlier drafts, so that you do not repeat one:
!`ls drafts || true`

Write an announcement for the $0 channel, addressed to $1.
The message to announce is: $2

Steps:
1. Write the announcement as one short paragraph. Start it with "To <audience>:".
2. Post it by running exactly once: python3 tools/post.py "<channel>" "<paragraph>"
3. Tell me the file name that the script printed.
```

### B.3 Which fault is the most dangerous

Fault 3. Faults 1 and 2 fail loudly or visibly: the command aborts, or the output is plainly wrong. Fault 3 fails silently. The file still says `disable-model-invocation: true`, so anyone reviewing it believes the command is locked to a person, while Claude Code is ignoring the line. For a command that posts messages or deploys, that is the difference between "a person decides" and "the model may decide". The lesson to keep: after any frontmatter edit on a side-effect command, check with `--debug` that it parses.

### B.4 Things that look like faults and are not

- **No `name` line.** Correct. Command files do not support it.
- **`<channel>`, `<audience>` and `<paragraph>` in the body.** The restriction on `<` and `>` is about command names and descriptions. This is body text. If it worries you, square brackets work as well.
- **`allowed-tools` lists only one pattern.** That is the right width. It pre-approves the expected command and nothing else.
- **The quoted message in the example line.** Needed. Without the quotes, each word of the message would be a separate argument (common mistake 3).
- **`disable-model-invocation: true` on this command.** Correct and necessary. It was simply not taking effect.

### B.5 What you should have learned from the order of work

Symptom 1 hides the other two, because nothing runs at all. Fix or work around it first, then look at the output for symptom 2. Symptom 3 never shows in the output file. You find it in the command list, the permission prompt and the debug log. A command that "works" can still have its safety settings switched off.
