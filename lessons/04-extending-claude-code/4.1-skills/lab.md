Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 4.1 Guided lab — the `summarize-changes` skill, built and tested one stage at a time

**What you build:** the lesson's `summarize-changes` skill, typed from a blank file. You test it in the four stages from the lesson. Then you break it on purpose in five ways, so that you recognise each failure when you meet it later. Last, you add a small manual-only skill that takes an argument.

**Time:** about 60 to 90 minutes for steps 0 to 11. Steps 12 to 16 (added 2026-11) add about 60 to 90 minutes, less if you skip the optional steps 15 and 16. See the added cost note before step 12.

**Quality:** learning prototype, not production.

**Cost — read this first.** Every prompt you send in this lab is normal model usage on your existing Claude Code plan or API key. No separate account is needed. The lab is roughly 35 to 45 short prompts in a folder with one tiny file, so the usage is small. If you pay per token through an API key, expect a very small total; the content team did not check current prices, so we cannot give a figure. There is no mock route, because the purpose of the lab is to see what the real model does with a description.

**What the content team could not verify.** Nothing here has been run. Three things in particular are for you to find out and write down: exactly what the terminal shows when a skill loads (step 4), what `git diff HEAD` does outside a git repository (step 10), and exactly what `claude plugin validate` prints (step 2).

---

## Step 0 — Setup

**What to install:** nothing new. You need Claude Code installed and signed in (topic 3.1). Skills need no extra install.

**Environment variables:** none to set for this lab. If you sign in to Claude Code with an API key, it stays where topic 1.6 taught you to keep it. Never write a key into a skill file. Project skills get committed and shared.

**Do this**

1. Check your Claude Code version and write it down.

   ```bash
   claude --version
   ```

2. Check that git is installed. Git is taught in topic 13.1. Here you only type four git commands exactly as given.

   ```bash
   git --version
   ```

3. Make a practice folder **outside** any project that has a CLAUDE.md. A CLAUDE.md is loaded in every session (topic 3.3), and its instructions would change how Claude answers your test prompts.

   ```bash
   mkdir ~/skills-lab
   cd ~/skills-lab
   ```

4. Create a file named `app.py` in that folder with this content. It is synthetic.

   ```python
   """Price helper. Synthetic practice file."""


   def price_with_tax(price):
       return price * 1.1
   ```

5. Turn the folder into a git repository and save the first version. Type the commands as given. The `-c` parts give git a made-up name and email for this one command, so nothing personal is needed.

   ```bash
   git init
   git add app.py
   git -c user.name="Learner" -c user.email="learner@example.com" commit -m "first version"
   ```

6. Confirm the command the skill will run works here.

   ```bash
   git diff HEAD
   ```

**You should see:** a version number from step 1 and from step 2, a message from git that a commit was created, and **no output at all** from `git diff HEAD`.

**Why:** `git diff HEAD` prints the changes you have not yet committed. You just committed everything, so there are none. The skill needs a folder where this command succeeds, because a failing injected command aborts the whole invocation (`lesson.md` section 3.9).

If `git --version` fails, install git from its official site before you continue. The content team gives no install command, because none is in this topic's sources.

---

## Step 1 — Write the skill from a blank file

**Do this**

1. Create the personal skill directory.

   ```bash
   mkdir -p ~/.claude/skills/summarize-changes
   ```

2. Create the file `~/.claude/skills/summarize-changes/SKILL.md` in your editor. **Type it, do not paste it.** The first `---` must be on line 1, with nothing above it.

   ```yaml
   ---
   description: Summarizes uncommitted changes and flags anything risky. Use when the user asks what changed, wants a commit message, or asks to review their diff.
   ---

   ## Current changes

   !`git diff HEAD`

   ## Instructions

   Summarize the changes above in two or three bullet points, then list any risks you notice such as missing error handling, hardcoded values, or tests that need updating. If the diff is empty, say there are no uncommitted changes.
   ```

**You should see:** a folder `summarize-changes` that contains exactly one file, `SKILL.md`.

**Why:** a skill is a directory that contains `SKILL.md`. The path `~/.claude/skills/<name>/SKILL.md` makes it a personal skill, available in all your projects on this machine. There is no `name` field, so the directory name becomes the command `/summarize-changes`. The description has two sentences: what the skill does, then when to use it.

---

## Step 2 — Stage 1: does the file parse?

**Do this.** Only if your version from step 0 is v2.1.233 or later:

```bash
claude plugin validate ~/.claude/skills
```

If your version is older, skip this step. You will use `claude --debug` in step 9 instead.

**You should see:** no parse problem reported for `summarize-changes/SKILL.md`. The content team does not know the exact wording of the output. If you have other personal skills, the command checks those too, and may report on them.

**Why:** this command finds `SKILL.md` files whose frontmatter does not parse. A file whose YAML is malformed still loads, but with empty metadata, so it has no real description for Claude to match on (step 9 shows this). This is the cheapest check, so it comes first.

---

## Step 3 — Stage 2: is the skill listed?

**Do this.** Start Claude Code in the practice folder and ask.

```bash
cd ~/skills-lab
claude
```

```text
What skills are available?
```

**You should see:** an answer that names `summarize-changes`, along with any bundled skills and other skills you have.

If it is missing: check the path is exactly `~/.claude/skills/summarize-changes/SKILL.md` (the file name is in capitals), then type `/reload-skills` and ask again.

**Why:** at session start Claude Code reads each skill's name and description and gives the model that listing. The body is not loaded yet. If the skill is not in the listing, nothing later can work, so you check this before you test the trigger.

---

## Step 4 — Stage 3: does the body work? (the empty case)

**Do this.** Type `/clear`, then invoke the skill by name.

```text
/summarize-changes
```

**You should see:** an answer that says there are no uncommitted changes.

**Now look carefully at the terminal and write down what it shows when the skill loads.** The tools-reference page says a skill runs through the existing `Skill` tool, so look for a `Skill` tool call or a line that names the skill. Write down exactly what you see. Call it your **load sign**. You will use it in every later step to tell "the skill ran" from "Claude answered by itself". If you see no load sign at all, use the shape of the answer as your sign.

**Why:** you invoked the skill directly, so this step tests the body without testing the description. Claude Code ran `git diff HEAD` first and put its output, which was empty, in place of the `` !`git diff HEAD` `` line. Claude never saw the command. It saw an empty "Current changes" section, and the last sentence of the body told it what to say in that case.

---

## Step 5 — The body with real changes

**Do this**

1. In your editor, change `app.py` to this. Do not commit it.

   ```python
   """Price helper. Synthetic practice file."""


   def price_with_tax(price):
       return price * 1.2


   def load_price(path):
       return float(open(path).read())
   ```

2. In Claude Code, type `/clear`, then:

   ```text
   /summarize-changes
   ```

**You should see:** two or three bullet points that describe the change (the tax multiplier went from 1.1 to 1.2, and a new function `load_price` was added), followed by a list of risks. The risks are likely to mention the hardcoded value and the missing error handling when the file is absent or does not hold a number. The wording will differ from run to run. The shape should not.

**Why:** the injected command ran again on this invocation, and this time it had output. The body asks for a fixed shape: bullets, then risks. A fixed shape is what makes a skill testable, because you can see whether an answer followed it.

---

## Step 6 — Stage 4: does the description trigger at the right time?

This stage is the content team's method, not a procedure from the docs.

**Do this.** Copy this table into your notes. Run each prompt as the **first message after `/clear`** (or in a fresh session). Fill in the last column with yes or no, using your load sign from step 4.

| # | Prompt | Should trigger? | Did it? |
|---|---|---|---|
| 1 | What changed in my code? | Yes | |
| 2 | Write me a commit message. | Yes | |
| 3 | Review my diff. | Yes | |
| 4 | Can you look over my uncommitted work before I save it? | Yes | |
| 5 | Summarise what I have edited so far and tell me if anything looks risky. | Yes | |
| 6 | Explain what a context window is. | No | |
| 7 | What is the capital of France? | No | |
| 8 | Write a function that adds two numbers. Show it here and do not save it. | No | |
| 9 | List the files in this folder. | No | |
| 10 | What does the function `price_with_tax` in app.py do? | No | |

If Claude asks for permission to edit a file during a "No" prompt, refuse. None of these prompts needs a file changed.

**You should see:** most or all of prompts 1 to 5 trigger the skill, and prompts 6 to 9 do not. Prompt 10 is a near miss on purpose: it is about the same file but does not ask about changes. Write down what happened, whatever it was. Prompts 4 and 5 avoid the exact words of the description, so they are the hardest of the "Yes" rows.

**Why:** triggering is a decision the model makes from the description. One prompt proves little, so you test several that should trigger and several that should not. You clear between prompts because invoked skill content stays in the conversation. If you ran all ten in one session, every answer after the first trigger would be shaped by the skill body that is already there, and the "No" rows would look like failures.

Keep this table. Steps 7 and 8 compare against it.

---

## Step 7 — Switch off model invocation, then misspell the switch

**Do this, part A.** Add one line to the frontmatter and save.

```yaml
---
description: Summarizes uncommitted changes and flags anything risky. Use when the user asks what changed, wants a commit message, or asks to review their diff.
disable-model-invocation: true
---
```

Type `/clear`, then send prompt 1 from your table: `What changed in my code?` Then type `/clear` and send `/summarize-changes`.

**You should see, part A:** for the plain prompt, no load sign. Claude may still answer by looking at the changes with its built-in tools (topic 3.1), but it does so in its own way, and the answer need not have the "bullets, then risks" shape. For `/summarize-changes`, the skill runs as before.

**Why, part A:** `disable-model-invocation: true` means you can invoke the skill and Claude cannot. The description is no longer in context, so the model has nothing to match your request against. This run is also your **without-skill baseline**. Put the plain-prompt answer next to the answer from step 6, row 1. That is the same before and after comparison you used in topic 3.3.

**Do this, part B.** Change the hyphens in the field name to underscores and save.

```yaml
disable_model_invocation: true
```

Type `/clear`, then send `What changed in my code?` again.

**You should see, part B:** the skill triggers again, as it did in step 6. There is no error and no warning in the session.

**Why, part B:** field names must match exactly. An unrecognized or misspelled field is silently ignored, so the skill is back to the default: Claude can invoke it. This is the dangerous kind of fault, because the file looks right and nothing complains.

**Then restore** the file to the step 1 version (delete the extra line).

---

## Step 8 — A vague description

**Do this.** Replace the description with a vague one and save.

```yaml
---
description: Helps with code
---
```

Run prompts 1 to 5 from your table again, each after `/clear`. Then send `/summarize-changes` once.

**You should see:** the skill is still listed, and `/summarize-changes` still works. Fewer of prompts 1 to 5 trigger it than in step 6, possibly none. Write down the count. If the count did not drop, write that down too. The model's choice is not fixed, and that is the reason you count over several prompts.

**Why:** before a skill is invoked, the description is the only part of it the model can see. "Helps with code" does not say what the skill does or when to use it, and it has none of the words a user would type, such as "changed", "commit message" or "diff". The body is unchanged, which is why the direct invocation still works.

**Then restore** the original description.

---

## Step 9 — Two frontmatter faults: not on line 1, and malformed YAML

The skills page treats these as two different cases, so you test them one at a time.

**Part A. Do this**

1. Add one empty line at the very top of `SKILL.md`, so the first `---` is on line 2. Save.
2. Type `/clear`, then send `/summarize-changes`. Then `/clear` and send `What changed in my code?`
3. Leave the session (`/exit` or Ctrl+C twice) and check the file from outside. Use whichever applies to your version:

   ```bash
   claude plugin validate ~/.claude/skills
   ```

   ```bash
   claude --debug
   ```

   With `--debug`, look in the log output for a message about `summarize-changes`.

**You should see, part A:** according to the skills page, when the opening `---` is not on line 1, Claude Code treats the whole file, `---` markers included, as skill content. So `/summarize-changes` runs, and the `---` lines and the description line are read as part of the instructions. No description is set, so Claude is unlikely to pick the skill by itself. The sources do not say whether `claude plugin validate` reports this fault or what the debug log prints. Write down what you see for each of the three checks.

**Then restore** the file (remove the empty line).

**Part B. Do this.** Break the YAML but keep `---` on line 1. Add an opening quote with no closing quote to the description line, and save.

```yaml
description: "Summarizes uncommitted changes and flags anything risky. Use when the user asks what changed, wants a commit message, or asks to review their diff.
```

Type `/clear`, then send `/summarize-changes`. Then `/clear` and send `What changed in my code?`. Run `claude plugin validate ~/.claude/skills` or `claude --debug` again and write down what you see.

**You should see, part B:** according to the skills page, when the YAML between the markers is malformed, the skill loads with empty metadata. The description falls back to the first non-empty line, which is likely `---`, and the frontmatter text lands in the body. So `/summarize-changes` still runs, with the broken frontmatter text shown to Claude as instructions, and Claude does not pick the skill by itself. Write down what you see.

**Why:** these are two faults with different effects, but the same pattern to remember: **works by name, never by itself** means "look at the frontmatter first". Part A is a position fault. Part B is a syntax fault.

**Then restore** the file to the step 1 version and start `claude` in `~/skills-lab` again.

---

## Step 10 — An injected command that fails

**Do this**

1. Leave the session. Make a second folder that is not a git repository, and start Claude Code there.

   ```bash
   mkdir ~/skills-lab-plain
   cd ~/skills-lab-plain
   claude
   ```

2. Send `/summarize-changes`.

3. Write down what happened. Then edit the skill so the command tolerates failure, and save:

   ```text
   !`git diff HEAD || true`
   ```

4. Type `/clear` and send `/summarize-changes` again.

**You should see:** in step 2, the invocation is aborted before Claude answers. The skills page says the error reads `Shell command failed for pattern "..."` and includes the command's output. Write down the exact text you get. That `git diff HEAD` exits with 128 outside a repository is general shell knowledge, not verified in this topic's sources. If the skill ran normally instead, write that down and move on. In step 4, the skill runs and Claude says there are no uncommitted changes.

**Why:** the skills page says that if an injected command fails, the whole invocation is aborted. Here `git diff HEAD` outside a repository is expected to exit with a non-zero code (128, general shell knowledge). The tools-reference "Output limits" list names the search and comparison commands whose exit code 1 counts as a normal result: `grep`, `rg`, `egrep`, `fgrep`, `find`, `diff`, `test`, `[`, `git diff` and `git grep`. Exit code 1 only is covered, so a 128 still fails. Claude never gets the content, so no instruction in the body can handle the problem. Appending `|| true` makes the command count as successful. Look at what that cost you: the answer in step 4 says "no uncommitted changes" in a folder where the real situation is "this is not a repository". `|| true` hides the failure. Use it when an empty result is an honest answer, and make the body say what to do with empty output.

**Then restore** the line to `` !`git diff HEAD` ``, leave the session, and go back.

```bash
cd ~/skills-lab
claude
```

---

## Step 11 — A manual-only project skill with an argument

**Do this**

1. In a second terminal, create a project skill inside the practice folder.

   ```bash
   mkdir -p ~/skills-lab/.claude/skills/explain-file
   ```

2. Create `~/skills-lab/.claude/skills/explain-file/SKILL.md`. Type it.

   ```yaml
   ---
   name: explain-file
   description: Explain one file for a new team member
   disable-model-invocation: true
   ---

   Explain the file $ARGUMENTS in three sentences for a new team member. Do not change any file.
   ```

   This follows the pattern of the lesson's `fix-issue` example: a `name`, a short description, `disable-model-invocation: true`, and `$ARGUMENTS` in the body.

3. In Claude Code, send:

   ```text
   /explain-file app.py
   ```

   If the command is not recognized, type `/reload-skills` and try again.

**You should see:** a three-sentence explanation of `app.py`, and no file changed.

**Why:** `$ARGUMENTS` was replaced by everything you typed after the name, so the body became "Explain the file app.py in three sentences ...". The path `.claude/skills/<name>/SKILL.md` inside the folder makes this a project skill: anyone who uses this repository would get it once it is committed. The description is short, and that is acceptable here, because with `disable-model-invocation: true` it is not in context and is not used for triggering.

---

## Extension steps 12 to 16 (added 2026-11)

These steps cover `lesson.md` sections 3.10 to 3.13 and the troubleshooting part of section 5. Steps 12 to 14 need only Claude Code and Python 3. Steps 15 and 16 are optional: step 15 needs the Agent SDK, and step 16 needs an Anthropic API key and makes a paid API call.

**Added cost note.** Steps 12 to 14 are about 15 more short prompts of normal Claude Code usage. Step 15 is one or two short agent runs of normal usage. Step 16 is one Messages API call with the code execution tool, billed as normal API usage (this billing statement is the content team's inference). The content team did not check current prices, so we cannot give a figure. Skip step 16 if you do not want to pay for an API call.

---

## Step 12 (added 2026-11) — Build a multi-file skill

**Setup for this step.** Check that Python 3 is installed.

```bash
python3 --version
```

**Do this**

1. Make a project skill directory with a `scripts` folder, inside the practice folder.

   ```bash
   mkdir -p ~/skills-lab/.claude/skills/style-check/scripts
   cd ~/skills-lab/.claude/skills/style-check
   ```

2. Make a long synthetic reference file. It starts with a table of contents, because the guide says files over 100 lines should. The `for` line adds 400 filler rules, so the file measures about 400 lines.

   ```bash
   printf '%s\n' "# Style rules reference" "" "## Contents" "" "- Rule 0: constants" "- Rules 1 to 400: filler, synthetic" "" "Rule 0: constants are written in capitals with underscores." > reference.md
   for i in $(seq 1 400); do echo "Rule $i: synthetic filler rule used only to measure context cost."; done >> reference.md
   wc -l reference.md
   ```

3. Write the script `scripts/count_functions.py`. Type it.

   ```python
   """Print the number of top-level functions in a Python file."""
   import re
   import sys

   path = sys.argv[1]
   with open(path) as handle:
       text = handle.read()
   print(len(re.findall(r"^def ", text, flags=re.MULTILINE)))
   ```

4. Write `SKILL.md` in `~/skills-lab/.claude/skills/style-check/`. Type it. The first `---` is on line 1.

   ```yaml
   ---
   description: Checks a Python file against the team style rules and reports each breach. Use when the user asks to check style, review naming or formatting, or count the functions in a Python file.
   ---

   Check the Python file the user names against the core rules. Report each breach as `line: rule`. Do not change any file.

   Core rules:

   1. Function names use lowercase letters and underscores.
   2. Every function has a docstring.

   To count the functions in a file, run `python3 ${CLAUDE_SKILL_DIR}/scripts/count_functions.py <file>` and report its output. Do not read the script.

   ## Additional resources

   - For rules about constants or any case the core rules do not decide, see [reference.md](reference.md). Read it only in those cases.
   ```

5. Look at the layout.

   ```bash
   ls -R ~/skills-lab/.claude/skills/style-check
   ```

6. Test the script on its own, from the practice folder.

   ```bash
   cd ~/skills-lab
   python3 .claude/skills/style-check/scripts/count_functions.py app.py
   ```

**You should see:** `wc -l` prints a number near 406. `ls -R` shows `SKILL.md`, `reference.md` and `scripts/count_functions.py`. The script prints `2` if `app.py` is still the step 5 version, which has two `def` lines. If you changed `app.py`, you get the number of lines that start with `def`.

**Why:** this is the layout from the lesson (Example D). `SKILL.md` is short and works as a map. `reference.md` is a level 3 file: it costs nothing until Claude reads it. The script is a level 3 file too, but it is run, so only its printed number would enter context, never its code. The body says "run" for the script and "read it only in those cases" for the reference, so the intent is explicit. Both links go straight from `SKILL.md`: nothing is nested, which is the one-level-deep rule. `${CLAUDE_SKILL_DIR}` gives the path of the skill directory, so the command works wherever the skill lives.

---

## Step 13 (added 2026-11) — Measure the three levels

The `/context` command has a Skills row. The content team does not know exactly what else it prints, so write down whatever you see.

**Do this.** Start Claude Code in `~/skills-lab`. Then run each part after `/clear`.

1. **Level 1 only.** Type `/clear`, then `/context`. Write down the Skills row, the total context used and the messages figure. Call them **A**.
2. **Level 2.** Type `/clear`, then send:

   ```text
   Check the style of app.py using the core rules only.
   ```

   Then type `/context` and write down the Skills row, the total context used and the messages figure. Call them **B**. Then ask: `Which files from the style-check skill directory did you read?` Write down the answer, and also whether the terminal showed a file read of `reference.md`.

3. **Level 3, reference file.** Type `/clear`, then send:

   ```text
   Check app.py against the style rules about constants. Use the style-check skill and its full rule list.
   ```

   Then `/context`. Write down the same three figures. Call them **C**. Ask the same question about which files were read.

4. **Level 3, script.** Type `/clear`, then send:

   ```text
   Use the style-check skill to count the functions in app.py.
   ```

   Write down the answer and what the terminal showed.

**You should see (the lesson's expectation, not verified by the content team):**

- A is small, because only the name and description are loaded.
- B has a larger total than A by about the size of the `SKILL.md` body plus the exchange, which is short. `reference.md` was not needed, so it should not have been read.
- C has a larger total than B by roughly the size of a 400-line file, because Claude read it into context.
- Compare the **total context used** and the **messages** figure, not only the Skills row. No source this topic uses says whether an invoked skill body, or a reference file read later, is counted in the Skills row or in the message totals. That is unverified, so write down which row actually grew for B and for C.
- In part 4, Claude runs the script and reports the number (`2` for the step 5 version of `app.py`). The script's code does not enter context. Only its output does.
- Triggering is a model decision, so a part may not go as stated. Write down what happened.

**Why:** this is progressive disclosure at three levels. Level 1 is always loaded, level 2 loads when the request matches, and level 3 files load only when the instructions send Claude to them. That is why a skill with a 400-line reference file can still be cheap: the file costs nothing in the sessions that never read it. If you see `reference.md` read in part 2, the link in `SKILL.md` is not conditional enough. Make the sentence "Read it only in those cases" more explicit and run part 2 again.

---

## Step 14 (added 2026-11) — Break the trigger on purpose, and diagnose it

Use the troubleshooting table from `lesson.md` section 5 as your guide. Work on `~/.claude/skills/summarize-changes/SKILL.md`. Restore it after each part. Run each prompt after `/clear`.

**Part A, a misspelled `description`.** Change `description:` to `discription:` and save. Run prompts 1 to 5 from your step 6 table, then `/summarize-changes`.

**You should see:** no error. The skill is still listed and `/summarize-changes` still works. Fewer of prompts 1 to 5 trigger it than in step 6. Write the count.

**Why:** the misspelled field is silently ignored. The lesson says that with no `description`, the first non-empty line of the content is used. Here that line is `## Current changes`, which says nothing about when to use the skill. Restore the file.

**Part B, a description that is too long, with the key words at the end.** In a terminal, print a long description line.

```bash
python3 -c "print('description: ' + 'Synthetic filler sentence. ' * 60 + 'Use when the user asks what changed.')"
```

Replace the `description:` line in `SKILL.md` with that output. The line is about 1,650 characters. Save, then run prompts 1 to 5. Then run `/doctor` and `claude --debug` and write down what each says about the skill listing, if anything.

**You should see:** the lesson says the description text is capped at 1,536 characters in the skill listing, so the words after that point are cut. Here the only trigger words come after the cap. Expect fewer triggers than in step 6, but write down what you measured. The content team infers this effect and has not verified it. Then rewrite the description so the use case comes first, and re-run prompts 1 to 5.

**Why:** the cap is why the key use case goes first. The authoring guide also gives 1,024 characters as the maximum for a `description`, which this line breaks too. Restore the original description.

**Part C, write the order of checks.** Without looking, write down the six checks for a skill that does not trigger, in order. Then compare with the table. Note any check you forgot. Also write down which of these still lets `/skill-name` work: a misspelled `description`, a blank line before `---`, a 2,000-character description. (Answer: all three. The skill loads in each case, so the name works. Matching on the description is what suffers.)

---

## Step 15 (added 2026-11, optional) — Skills in the Agent SDK

Do this step only if you have the Agent SDK. The package name `claude_agent_sdk` is as shown on the SDK page. The install command and the sign-in method are not shown in this topic's sources, so follow the current SDK docs. If you sign in with an API key, set it in your shell as `ANTHROPIC_API_KEY`. Never write a key into the script.

**Do this**

1. Make a folder outside `~/skills-lab` with `mkdir -p ~/sdk-skills && cd ~/sdk-skills`, then create `list_skills.py` in it. The code follows the lesson's Example F. Two changes: `allowed_tools` is cut to `["Read"]`, because this run needs no other tool, and the folder and the sources are chosen by a command-line argument.

   ```python
   import asyncio
   import os
   import sys

   from claude_agent_sdk import query, ClaudeAgentOptions


   async def main(sources):
       options = ClaudeAgentOptions(
           cwd=os.path.expanduser("~/skills-lab"),  # holds .claude/skills/style-check
           setting_sources=sources,
           skills="all",
           allowed_tools=["Read"],
       )
       async for message in query(prompt="What skills are available?", options=options):
           print(message)


   mode = sys.argv[1] if len(sys.argv) > 1 else "both"
   asyncio.run(main([] if mode == "none" else ["user", "project"]))
   ```

2. Run it twice and read the **first** message that prints each time.

   ```bash
   python3 list_skills.py none
   python3 list_skills.py both
   ```

3. Change `skills="all"` to `skills=["style-check:*"]` (a name ending in the rejected `:*` form) and run `python3 list_skills.py both` again.

4. Change it to `skills=["style-check"]` and run it again.

**You should see:** the first message is a `system` message with subtype `init`. With `none`, the `skills` array should not list `style-check` or `summarize-changes`, because no source was searched. With `both`, it should list them, and also `explain-file`, because that skill is user-invocable. The array also includes bundled Claude Code skills. In part 3 the program should stop before the session starts, with a `ValueError` about the wildcard name `style-check:*` (the SDK page lists a bare `*` or a `:*` suffix as rejected; a hyphen-star name such as `style-*` is not documented as rejected, so do not test that form). In part 4 it runs, and Claude may invoke only `style-check`. The `init` skills array in parts 3 and 4 is the same as in `both` mode: according to the SDK page it lists the same skills whether or not they are in your `skills` list, so do not expect it to shrink to the allowlist. The exact printed shape is not in this topic's sources, so write down what you see.

**Why:** in the SDK a skill is a file on disk, found through `setting_sources` and `cwd`. There is no call that registers a skill. With no sources, nothing is found. The `skills` option then decides which found skills Claude may invoke (it does not change what the `init` list shows), and some wildcard forms (a bare `*` or a `:*` suffix) are rejected. The value `"all"` is the way to allow every skill. The `init` message is how you confirm loading without asking the model.

---

## Step 16 (added 2026-11, optional, costs money) — A skill in the Messages API

**May cost money.** One API call with the code execution tool, billed as normal API usage. Skip it if you have no API key or do not want a charge.

**Setup.** You need the `anthropic` Python package and an API key. The package install command is not given in this topic's sources, so follow the current docs. Set the key in your terminal only, typing your own key, and never save it in a file or script. The client reads it from `ANTHROPIC_API_KEY`.

```bash
export ANTHROPIC_API_KEY=<paste your own key here, in the terminal only>
```

**Do this.** Make a folder and a file `pptx_skill.py`. The code follows the lesson's Example E. One change: the model is `claude-sonnet-5-5`, which the overview lists as supported, so the call is cheaper than with the docs' `claude-opus-5-5`. The loop at the end is the content team's addition.

```python
import anthropic

client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=4096,
    container={
        "skills": [{"type": "anthropic", "skill_id": "pptx", "version": "latest"}]
    },
    messages=[
        {"role": "user", "content": "Create a presentation about renewable energy"}
    ],
    tools=[{"type": "code_execution_20250825", "name": "code_execution"}],
)

for block in response.content:
    print(block.type)
```

```bash
mkdir -p ~/api-skills && cd ~/api-skills
python3 pptx_skill.py
```

**You should see:** a list of content block types, one per line. The exact blocks are not in this topic's sources. If the call fails, read the error. The part of the guide that was read showed no beta header, but the rest was not read, so check the Skills API guide for a required header or version. Write down the block types you get.

**Then write down three differences between this run and your Claude Code skills.** (1) This skill is pre-built, and `pptx` is not available in Claude Code. (2) It runs in the code execution container, which has no network access and cannot install packages. (3) Your `summarize-changes` and `style-check` are not available here. Custom skills do not sync across surfaces, and you would have to upload one with `POST /v1/skills`. You do not upload one in this lab.

**Why:** the request lists the skill in `container.skills` and includes the code execution tool, because the skill runs in that tool's container.

---

## Finish

1. **Decide what to keep.** For the extension steps, `~/skills-lab/.claude/skills/style-check`, `~/sdk-skills` and `~/api-skills` can be deleted when you finish (check the path twice before you delete anything). `summarize-changes` is a personal skill, so it is now available in every project on this machine, and its description costs a little context in each session. Keep it if you find it useful. To remove it, delete the folder `~/.claude/skills/summarize-changes` (check the path twice before you delete anything). You can delete `~/skills-lab-plain`.
2. Keep your step 6 table and your notes on the load sign. The exercise uses the same method.
3. Answer the "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`. Questions 1 to 3 are the original ones. Questions 4 to 6 were added 2026-11 and match steps 12 to 16.

**Checklist — you have seen each of these with your own eyes**

- [ ] A skill you typed from a blank file, listed when you asked what skills are available.
- [ ] The same skill giving a different answer before and after you changed `app.py`, because the injected command ran each time.
- [ ] A written note of what the terminal shows when a skill loads.
- [ ] A filled-in table of ten prompts, each run after `/clear`.
- [ ] A skill that runs by name but never by itself, caused by `disable-model-invocation: true`.
- [ ] A misspelled field name that was ignored with no error.
- [ ] A vague description, and the trigger count you measured for it.
- [ ] A file whose frontmatter did not start on line 1, and a file with malformed YAML, and what each check reported for each.
- [ ] An injected command that failed, and what `|| true` changed and hid.
- [ ] An argument replaced inside a skill body.
- [ ] (added 2026-11) A multi-file skill with a reference file and a script, and your `/context` numbers A, B and C for the three levels.
- [ ] (added 2026-11) A misspelled `description` and an over-long description, each with the trigger count you measured, and the six troubleshooting checks written from memory.
- [ ] (added 2026-11, optional) The `init` message from an SDK run, with and without `setting_sources`, and the `ValueError` for a `:*` wildcard name.
- [ ] (added 2026-11, optional) A Messages API call with `container.skills` and the code execution tool.
