Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 4.2 Guided lab — a probe command, then a command with a side effect

**What you build:** two custom commands in a throwaway project. The first, `/probe`, changes nothing. It only shows you what Claude receives after Claude Code has replaced your placeholders. The second, `/log-entry`, writes one line to a local file. You use it to see who can invoke a command, what `allowed-tools` does, and how a command becomes a skill.

**Time:** about 60 to 90 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Every time you invoke a command, Claude Code makes a normal model call. The lab is about 25 to 30 short turns with very small prompts, so expect a very small total, the same kind of cost as any short Claude Code session (topic 3.1). We did not check current prices, so we cannot give a figure. There is no mock route for this lab, because its purpose is to see what the real tool does. The exercise has a free static check.

**How to read the "You should see" notes.** A custom command is a prompt, not a program. Claude's wording differs from run to run. Compare the facts (which value landed in which place), not the wording.

**Several details are unverified.** The lesson's last section lists things the docs do not state for `.claude/commands/` files. This lab is where you check them. Step 16 has a table for your findings.

---

## Step 0 — Setup

**Do this**

1. Check that Claude Code is installed (topic 3.1).

   ```bash
   claude --version
   ```

2. There is nothing else to install and **no environment variable to set** for this topic. Do not put any key or token into a file in this lab.

3. Make a working folder and the commands folder. A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   mkdir -p .claude/commands
   ```

4. Start a session in that folder.

   ```bash
   claude
   ```

**You should see:** a version number, then a running Claude Code session whose working folder is `work/`.

**Why:** a project command is a Markdown file in the project folder `.claude/commands/`. Commands are typed inside a session. No package is involved.

**Starting a new session.** Several steps say "start a new session". That means: end the session the way you learned in 3.1, then run `claude` again in `work/`. The docs say Claude Code picks up added and edited files in *skill* directories during a session. They do not say the same for `.claude/commands/`. So when a step depends on a file you just created or changed, a new session is the safe route.

---

## Step 1 — Look at the commands you already have

**Do this.** In the session, type only `/` and wait. Then type `/he` and watch the list.

**You should see:** a list of commands. Typing letters filters the list.

**Why:** `/` lists commands and letters filter them. Some entries are built-in commands, which "execute fixed logic directly". Others are prompt-based: they send a stored prompt to Claude. The commands you write in this lab are prompt-based.

Press Escape or delete the text so that nothing is sent.

---

## Step 2 — Your first command, with `$ARGUMENTS`

**Do this.** Create `.claude/commands/probe.md` with this content.

```markdown
---
description: Lab probe that shows how command arguments are substituted
argument-hint: "[anything]"
---

This is a test of argument substitution. Do not use any tools.
Reply with every line below this sentence, copied exactly as you received it, inside one code block. Add nothing else.

ALL: [$ARGUMENTS]
```

Start a new session. Type `/pro` and look at the list. Then send:

```text
/probe one two three
```

**You should see:** `/probe` in the list, with the hint `[anything]`. Claude's reply is a code block containing `ALL: [one two three]`.

**Why:** the file name gives the command name: `probe.md` becomes `/probe`. `$ARGUMENTS` holds everything typed after the command name. Claude never sees the placeholder, only the finished text. There is no `name` line in the frontmatter, because command files do not support that field.

**If `/probe` is not in the list:** check the path (`work/.claude/commands/probe.md`) and that you started the session inside `work/`.

---

## Step 3 — No argument at all

**Do this.** Send:

```text
/probe
```

**You should see:** `ALL: []`, with nothing between the brackets.

**Why:** nothing checks that an argument was given. An empty `$ARGUMENTS` leaves a gap in the prompt. In a real command that gap sits inside a sentence, for example "Fix GitHub issue  following our coding standards", and Claude has to guess. Remember this for the exercise.

---

## Step 4 — Arguments by position

**Do this.** Add three lines to the end of `probe.md`:

```markdown
FIRST: [$0]
SECOND: [$1]
THIRD: [$ARGUMENTS[2]]
```

Start a new session and send:

```text
/probe "hello world" second third
```

**You should see:**

```text
ALL: ["hello world" second third]
FIRST: [hello world]
SECOND: [second]
THIRD: [third]
```

**Why:** positions are 0-based, so `$0` is the first argument. `$N` is shorthand for `$ARGUMENTS[N]`. Indexed arguments use shell-style quoting, so the quoted `"hello world"` is one argument. `$ARGUMENTS` always expands to the full string exactly as typed, so the quote marks are still there on the `ALL` line.

---

## Step 5 — Forget the quotes on purpose

**Do this.** Send:

```text
/probe hello world second third
```

**You should see:** `FIRST: [hello]`, `SECOND: [world]`, `THIRD: [second]`. The word `third` appears only on the `ALL` line.

**Why:** without quotes, each word is its own argument. The quoted value is split in two, every value after it lands one place too late, and the last one falls off the end. This is common mistake 3 in the lesson. Note that nothing warned you.

---

## Step 6 — Arguments by name

**Do this.** Add one line to the frontmatter of `probe.md`, below `argument-hint`:

```yaml
arguments: [city, days]
```

Add two lines to the end of the body:

```markdown
CITY: [$city]
DAYS: [$days]
```

Start a new session and send:

```text
/probe "New Delhi" 3
```

**You should see:** `CITY: [New Delhi]` and `DAYS: [3]`. The lines `FIRST` and `SECOND` show the same two values. The line from step 4, `THIRD: [$ARGUMENTS[2]]`, now shows the literal text `$ARGUMENTS[2]` between the brackets, because only two arguments were passed.

**Why:** with `arguments: [city, days]`, `$city` is the first argument and `$days` the second. Names make the body easier to read than `$0` and `$1`. The literal `$ARGUMENTS[2]` is expected, not a fault: the docs say an indexed placeholder with no matching argument stays in the content unchanged. A named placeholder with no matching argument is different: it expands to an empty string (you can test this by sending `/probe Paris`, where `DAYS: []` should appear). The docs page does not show a complete sample of named arguments in a command file, so this step is your verification. Write the result in the step 16 table.

---

## Step 7 — A body with no placeholder

**Do this.** Create a second file, `.claude/commands/no-slot.md`:

```markdown
---
description: Lab probe with no argument placeholder
---

This is a test. Do not use any tools.
Reply with everything you received after this sentence, copied exactly, inside one code block. Add nothing else.

The entry is:
```

Start a new session and send:

```text
/no-slot buy milk
```

**You should see:** `The entry is:` followed, at the end of the content, by a line `ARGUMENTS: buy milk`.

**Why:** when you pass arguments and the body has no placeholder, Claude Code appends `ARGUMENTS: <your input>` to the end of the content. Your input is not lost, but you did not choose where it goes. This is common mistake 4.

Delete `no-slot.md` when you have seen it.

---

## Step 8 — The command must start the message

**Do this.** Send this as one message:

```text
please run /probe alpha beta
```

**You should see:** no direct invocation. The message is treated as ordinary text. Claude may answer in words. It may also decide to invoke `/probe` by itself. Either is a valid observation. Write down which one you saw.

**Why:** a command is recognised only at the start of your message. If Claude invoked the command anyway, you have just seen the most important fact in the lesson: by default, Claude can invoke a command file on its own, because its description is in Claude's context. Step 11 comes back to this.

---

## Step 9 — A command with a side effect

A side effect is a change outside the conversation. Here it is one line added to a local file. Nothing leaves your machine.

**Do this**

1. Create `stamp.py` in `work/`. This is a helper script, not a command.

   ```python
   """Lab helper. Appends one line to changelog.txt. Synthetic and local only."""
   import sys
   from datetime import date

   if len(sys.argv) != 2:
       raise SystemExit('Usage: python3 stamp.py "<text>"')

   with open("changelog.txt", "a", encoding="utf-8") as handle:
       handle.write(f"{date.today().isoformat()} {sys.argv[1]}\n")
   print("added:", sys.argv[1])
   ```

2. Create `.claude/commands/log-entry.md`.

   ```markdown
   ---
   description: Add one line to the project changelog
   argument-hint: "[text]"
   ---

   Add this entry to the changelog: $ARGUMENTS

   Run exactly this command, once: python3 stamp.py "<the entry text>"
   Then tell me the line that the script printed.
   ```

3. Start a new session and send:

   ```text
   /log-entry Lab started
   ```

4. If Claude Code asks for permission to run the command, approve it **for this one time only**. Do not choose an option that allows it always.

5. In a second terminal, look at the file:

   ```bash
   cat changelog.txt
   ```

**You should see:** a permission prompt for the `python3 stamp.py ...` command, unless you have already told Claude Code to allow it. After approval, Claude reports `added: Lab started`, and `changelog.txt` holds one line with today's date and `Lab started`.

**Why:** a permission prompt is the question Claude Code asks before it runs a shell command or edits a file. A permission rule is a saved answer to that question (allow or deny). This lab assumes only the default prompts. The body is ordinary prompt text. Claude reads it and uses its normal tools, and every action goes through the normal prompts. The command file by itself grants nothing.

---

## Step 10 — Pre-approve one tool pattern with `allowed-tools`

**Do this.** Add one line to the frontmatter of `log-entry.md`:

```yaml
allowed-tools: Bash(python3 stamp.py *)
```

Start a new session and send:

```text
/log-entry Second entry
```

Then, as your **next** message in the same session, send this plain text:

```text
Run this command again: python3 stamp.py "third entry"
```

**You should see:** no permission prompt on the first message. A permission prompt on the second message. Deny it or approve it once, as you like.

If you saw no prompt in step 9 either, you have already allowed this command in your settings, and this step will show no difference. That is a finding too.

**Why:** `allowed-tools` lists tools Claude may use without asking, during the turn that invokes the command. The grant clears when you send your next message. Two things it does **not** do. It does not restrict Claude to those tools: the docs say it "does not restrict which tools are available". And it does not last. To block a tool you write a deny rule in your Claude Code permission settings (a saved "never allow this" answer). This lab does not cover how to write one.

The pattern is narrow on purpose: one script, not `Bash(*)`.

---

## Step 11 — Who can invoke it

**Do this**

1. Start a new session. Send this plain text:

   ```text
   List the skills or custom commands that you could invoke yourself, with their descriptions. Do not invoke any of them.
   ```

   Note whether `log-entry` and `probe` are in the answer.

2. Add one line to the frontmatter of `log-entry.md`:

   ```yaml
   disable-model-invocation: true
   ```

3. Start a new session and send the same plain-text question again.

4. Then send:

   ```text
   /log-entry Typed by a person
   ```

**You should see:** in part 1, both commands are listed with their descriptions. In part 3, `probe` is listed and `log-entry` is not. In part 4, the command still runs and a line is added.

Claude's answer to a "what can you do" question is not a formal report, so treat this as evidence, not proof. If the lists look the same, write that down.

**Why:** with default settings, the description is in Claude's context and both you and Claude can invoke the command. With `disable-model-invocation: true`, you can still invoke it, Claude does not load it on its own, and its description is not in context. The docs say to use this line for workflows with side effects or where you control the timing, such as `/commit`, `/deploy` and `/send-slack-message`. `/log-entry` writes a file, so it qualifies. `/probe` changes nothing, so the default is acceptable there.

One honest limit: this line stops Claude from loading *the command*. It does not stop Claude from editing `changelog.txt` with its ordinary tools if you ask it to. Blocking an action is the job of deny rules in your permission settings, not of this line.

---

## Step 12 — Run a shell command before Claude sees the prompt

**Do this.** Add three lines to the end of `probe.md`:

```markdown
NOW: !`date`
GLUED:!`date`
ORDER: !`echo got-$ARGUMENTS`
```

Start a new session and send:

```text
/probe hello
```

**You should see**

- `NOW:` followed by a real date and time. Claude Code ran `date` and pasted the output in before Claude saw anything.
- `GLUED:!` followed by the literal text `` `date` ``. Nothing ran.
- `ORDER:` followed by either `got-hello` or `got-`. Write down which one.

**Why**

- `` !`<command>` `` is bash injection. The shell command runs before the content is sent to Claude, and its output replaces the placeholder.
- The inline form is recognised only when `!` is at the start of a line or right after whitespace. On the `GLUED` line the `!` follows a colon, so it is not recognised.
- The `ORDER` line tests something the lesson marks as unverified: whether arguments are substituted before or after injected commands run. `got-hello` means your typed argument was substituted first and then reached the shell. `got-` means the shell ran first and saw an empty shell variable. If you saw `got-hello`, think about what that means: text typed after a command name can become part of a shell command. Until you have checked the current docs, do not put an argument placeholder inside an injected command. Remove the `ORDER` line now.

---

## Step 13 — An injected command that fails

**Do this.** Replace the `GLUED` line in `probe.md` with:

```markdown
FILES: !`ls no-such-folder`
```

Start a new session and send `/probe hello`. Note what happens.

Then change the line to:

```markdown
FILES: !`ls no-such-folder || true`
```

Start a new session and send `/probe hello` again.

**You should see:** the first time, the invocation is aborted. Claude does not receive the prompt and you get an error about the command. The second time, Claude replies normally. The `FILES:` line is empty or holds the shell's "no such file" message.

**Why:** a failed injected command aborts the whole invocation. `ls` on a missing folder exits 1 on macOS. The docs treat exit code 1 as a normal result only for search and comparison commands (`grep`, `rg`, `egrep`, `fgrep`, `find`, `diff`, `test`, `[`, `git diff`, `git grep`), and `ls` is not on that list, so it fails. Do not swap in `grep` or `diff` for this step: they would exit 1 and not abort. If your `ls` does not abort, use `cat no-such-file` or `false` instead. With the default `bash` shell, `|| true` makes the line exit with zero, so the invocation continues. This is common mistake 8. The typical real case is a command that works on the author's machine, where the folder exists, and aborts for everyone else.

---

## Step 14 — Break the frontmatter, then find the error

**Do this**

1. In `log-entry.md`, delete the closing quote of the hint, so the line reads:

   ```yaml
   argument-hint: "[text]
   ```

2. Start a new session with debug output:

   ```bash
   claude --debug
   ```

3. Type `/log` and look at the list entry. Then send:

   ```text
   /log-entry After breaking the frontmatter
   ```

4. Look in the debug output for a parse error that names the file.

5. Put the quote back and save.

**You should see:** `/log-entry` still exists and still runs. But the hint is gone, the permission prompt from step 9 is back, and the debug output shows a parse error for the frontmatter.

**Why:** malformed YAML frontmatter loads the body with empty metadata. So the command still works, and every setting is silently ignored. That includes `disable-model-invocation: true`. A broken quote can turn a "person only" command back into one Claude may start by itself, with no warning. This is common mistake 9. `--debug` shows the parse error.

---

## Step 15 — Turn the command into a skill, and see which one wins

**Do this**

1. Make a skill folder and copy the command into it as `SKILL.md`.

   ```bash
   mkdir -p .claude/skills/log-entry
   cp .claude/commands/log-entry.md .claude/skills/log-entry/SKILL.md
   ```

2. In the **skill** copy only, change the command line in the body so that the entry gets a prefix:

   ```markdown
   Run exactly this command, once: python3 stamp.py "skill: <the entry text>"
   ```

3. Start a new session. Send:

   ```text
   /log-entry Which one ran
   ```

4. Look at the last line of `changelog.txt`.

5. Delete the old command file and run the command once more.

   ```bash
   rm .claude/commands/log-entry.md
   ```

   ```text
   /log-entry Only the skill is left
   ```

**You should see:** in part 4, the line starts with `skill:`. In part 5, `/log-entry` still works and the line again starts with `skill:`.

**Why:** a skill beats a `.claude/commands/` file of the same name. While both existed, editing the command file would have changed nothing, which is common mistake 6. The conversion itself is the documented one: move `.claude/commands/<name>.md` to `.claude/skills/<name>/SKILL.md`. The folder name becomes the command, so you still type the same thing. The skill folder can now hold supporting files beside `SKILL.md`, which a single command file cannot.

**Optional.** If your Claude Code is v2.1.233 or later, check that the skill's frontmatter parses:

```bash
claude plugin validate .claude/skills
```

The documented path is the skills folder. The docs page does not say this command covers `.claude/commands/`.

---

## Step 16 — Record what you verified

The lesson lists points the docs do not state for command files. Fill this table from what you saw. Keep it in your notes.

| Point | Step | What I saw |
|---|---|---|
| `$ARGUMENTS`, `$N` and `$ARGUMENTS[N]` work in a `.claude/commands/` file | 2, 4 | |
| Named arguments (`arguments:` and `$name`) work | 6 | |
| `` !`command` `` works in a `.claude/commands/` file | 12 | |
| Order of injection and argument substitution | 12 | |
| A new or edited command file is picked up without a new session (try it once, if you want to know) | any | |
| With `disable-model-invocation: true`, the command leaves Claude's list | 11 | |
| Malformed frontmatter: command still runs, settings ignored | 14 | |
| A skill wins over a command of the same name | 15 | |

If a result differs from the lesson, trust what you saw, then check the current docs page listed in `resources.md`.

---

## What you now have

- `/probe`: a tool you can reuse whenever you are unsure what a placeholder expands to.
- `/log-entry` as a skill, locked to a person, with one narrow pre-approved tool.
- First-hand answers to the lesson's unverified points.

Keep the `work/` folder until you have finished `exercise.md` and `debug.md`. Both use a fresh folder, but you may want `/probe` again.
