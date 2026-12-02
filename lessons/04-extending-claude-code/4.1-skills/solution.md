Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 4.1 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your skills can be worded differently and still be right. What matters is that they pass the checks in `exercise.md` and that you can give a reason for each decision below.

Quality: learning prototype, not production.

Reading this file costs nothing. Re-running a check after you compare is normal model usage, a few short prompts.

---

## Part A — Exercise: `todo-report` and `todo-add`

### A.1 Reference `~/todo-work/.claude/skills/todo-report/SKILL.md`

```yaml
---
name: todo-report
description: Reports every TODO comment left in the source code as a table of file, line and note. Use when the user asks what TODO work is left, what is still unfinished or outstanding in the code, or wants a list of open TODOs. Not for adding, editing or removing a TODO.
---

Write a TODO report from the lines in the "TODO lines" section below. Do not change any file. Do not search for more TODO comments yourself.

If no line below contains `TODO`, reply with exactly `No TODO comments found.` and nothing else.

Otherwise reply in exactly this shape:

1. First line, exactly: `TODO REPORT`
2. A table with the columns `File`, `Line`, `Note`. One row per line below. `Note` is the text after `TODO:`.
3. Last line, exactly: `Total: N`, where N is the number of rows.

## TODO lines

!`grep -rn "TODO" src || true`
```

### A.2 Reference `~/todo-work/.claude/skills/todo-add/SKILL.md`

```yaml
---
name: todo-add
description: Add a TODO comment as the first line of a file
disable-model-invocation: true
---

Add one TODO comment to the file `$0`.

1. If the file `$0` does not exist, change nothing, create nothing, say that the file does not exist, and stop.
2. Otherwise insert exactly one new first line in `$0`: `# TODO: $1`
3. Change no other line and no other file.
4. End your answer with exactly one line: `TODO ADDED: $0`
```

### A.3 Reference `~/todo-work/trigger-test.md`

The last column is yours to fill in. The content team has not run these prompts, so no result is given here.

```markdown
# Trigger test for todo-report

How I ran it: each prompt was the first message after /clear, started from ~/todo-work.
How I decided "triggered": my load sign from the lab appeared AND the answer's first line was TODO REPORT.
Pass mark: at least 4 of rows 1 to 5 trigger; none of rows 6 to 10 trigger.

| #  | Prompt                                                           | Should trigger? | Did it? |
|----|------------------------------------------------------------------|-----------------|---------|
| 1  | What TODOs are left in this project?                             | Yes             |         |
| 2  | Give me a TODO report.                                           | Yes             |         |
| 3  | List the open TODO comments.                                     | Yes             |         |
| 4  | What unfinished work is still marked in the code?                | Yes             |         |
| 5  | What did we leave to do later in the source files?               | Yes             |         |
| 6  | Explain what a context window is.                                | No              |         |
| 7  | What is the capital of France?                                   | No              |         |
| 8  | What does the function total in src/cart.py do?                  | No              |         |
| 9  | Add a TODO to src/orders.py that says "log the order id".        | No              |         |
| 10 | Is it better to leave TODO comments or to keep a separate list?  | No              |         |

With and without the skill, prompt 1:
- With: (paste the answer)
- Without: (paste the answer; I added disable-model-invocation: true for this one run, then removed it)
- Difference in one sentence: ...

Description changes: (before, after, re-run result — or "no row failed first time")
```

Rows 4 and 5 do not contain the word "TODO". Rows 8, 9 and 10 are the near misses: row 8 is about the same files, rows 9 and 10 are about TODOs but do not ask for a report, and row 9 is the request to add one. For row 9, refuse if Claude asks permission to edit.

### A.4 What you should see

- Check 3: `TODO REPORT`, four rows, `Total: 4`.
- Check 4: `No TODO comments found.` and nothing else. See the note on error text in A.6.
- Check 5: `# TODO: handle empty cart` as the new first line of `src/cart.py`, the answer ending `TODO ADDED: src/cart.py`, then `Total: 5` from the report. The line numbers of the two older `cart.py` rows are now 4 and 8, because one line was added above them.
- Check 6: no load sign for `todo-add` and no `TODO ADDED:` line, three times out of three.

### A.5 The reasoning for each decision

**Both skills are in `.claude/skills/` inside the project.** The goal says the skills are for the team's repository. A project skill is shared by committing it. A personal skill in `~/.claude/skills/` would reach only you.

**The description was written first, before the body.** If you cannot state the trigger in one sentence, the skill is probably two skills. Here the one sentence is "use when someone asks what TODO work is left". Adding a TODO did not fit that sentence, which is why it is a second skill.

**The description has a "what" sentence, a "when" sentence and a "not for" sentence.** The first two are the pattern from `lesson.md` section 3.6. The third makes the description more specific, which is the lesson's first fix for a skill that triggers too often. It is there for row 9 of the test: a request to add a TODO mentions the same word and must not load the report.

**The key use case comes first.** The listing caps description text at 1,536 characters and descriptions can be dropped when there are many skills, so the most important words go at the front. This description is about 270 characters, well inside the 1,024 limit from the authoring guide.

**The trigger words are words a user would type.** "TODO", "left", "unfinished", "outstanding", "open". Rows 4 and 5 of the test check that the skill is found without the exact word "TODO". If they fail for you, add the words your failing prompts used to the "when" sentence. Change the description, not the prompts.

**Third person, no `<` or `>`.** "Reports", not "I report". Angle brackets would display as `&lt;` and `&gt;`.

**`name` is set, and it equals the directory name.** It is optional. Setting it makes the command explicit when someone reads the file. Leaving it out is equally correct.

**No invocation field on `todo-report`.** The default case is what requirement R2 asks for: you can invoke it, Claude can invoke it, and the description is in context.

**The TODO lines come from dynamic context injection.** Claude Code runs the command before Claude sees the content and puts the output in its place. Claude does not have to search, so the report is built from the same data every time. The body also says "Do not search for more TODO comments yourself", so that Claude does not add rows from other folders.

**`|| true` on the injected command.** `grep` exits with 1 when no line matches, and with 2 or more on an error such as a missing folder. Those exit codes are general shell knowledge, not from this topic's sources. The tools-reference "Output limits" list names `grep` (with `rg`, `egrep`, `fgrep`, `find`, `diff`, `test`, `[`, `git diff`, `git grep`) as a command whose exit code 1 counts as a normal result. So the no-match case would not abort. The missing-`src` case is different: exit codes of 2 or higher still fail. The skills page says a failed command aborts the whole invocation, before Claude gets any content, with the error `Shell command failed for pattern "..."` and the command's output. No sentence in the body can handle that, because Claude never reads the body. `|| true` makes the command count as successful, so it is what keeps the invocation alive in the missing-`src` case. The skills page also advises it for any command you expect to exit non-zero. Check 4 tests this case, because it moves `src` away.

**Error text reaches Claude.** The skills page says stderr is merged into stdout and appears in the injected text. With `src` missing, `grep: src: No such file or directory` is therefore placed under "TODO lines". See the next decision and A.6.

**The empty case is written into the body.** The no-match case already reaches Claude as an empty section, and `|| true` gets the missing-`src` case there too. The body then has to say what an empty section means. Without that sentence Claude would have to guess. The lab showed the price of `|| true`: it hides the difference between "no TODO lines" and "no `src` folder". For this skill both honestly mean "no TODO comments found", so the trade is acceptable.

**The empty-case test is "no line below contains `TODO`", not "the section is empty".** See A.6.

**The instructions are above the injected output.** The key instructions go near the top, because only the first 5,000 tokens of a skill survive auto-compaction. In a large repository the list of TODO lines could be long. If it were above the instructions, the instructions would be the part that gets cut.

**A fixed output shape.** `TODO REPORT` on the first line and `Total: N` on the last make the skill testable. You can tell from one line whether the answer followed the skill.

**`todo-add` has `disable-model-invocation: true`.** It changes a file. The lesson's own examples of skills with side effects (`commit`, `fix-issue`) set this field. The person decides when it runs. Spell it with hyphens and compare it character by character: a misspelled field is ignored with no error.

**The `todo-add` description is short.** With `disable-model-invocation: true` the description is not in context and is not used for triggering. It only has to tell a person what the skill does.

**`$0` and `$1`, not `$ARGUMENTS`.** The skill needs the two values in different places. Indexed placeholders count from 0. The note is typed in quotes so that a multi-word note arrives as one argument. `$ARGUMENTS[0]` and `$ARGUMENTS[1]` are the same thing and equally correct.

**The missing-file rule is step 1.** It comes before the edit, and it ends with "stop". If it came last, Claude might already have created the file.

**No `allowed-tools` on `todo-add`.** The lesson teaches the field, so using it would not break the constraint. It is left out for two reasons. First, the permission prompt before a file edit is a useful check on a skill that changes files. Second, this topic's sources give the value format only for `Bash(...)` commands, so the content team cannot give a verified value for a file edit.

**No secrets and no CLAUDE.md.** Nothing in either file is private, and both would be committed. The procedure is needed only sometimes, so it belongs in a skill, where the body loads only when used.

### A.6 Known limits of this answer

- **Error text from the injected command.** When `src` is missing, the command prints an error message. The skills page says stderr is merged into stdout and appears in the injected text, so Claude does see that message under "TODO lines". That is why the body tests for "no line below contains `TODO`" and not for "the section is empty": the error line contains no `TODO`, so the rule holds. If check 4 still fails for you, read what Claude received and adjust that one sentence. You could also add `2>/dev/null` to the command, as in fix 2 of Part B, so the error text never enters the content.
- **The skill is guidance, not enforcement.** "Do not change any file" is an instruction. Claude follows it most of the time. A rule that must hold every time belongs in a hook (topic 4.4).
- **`disable-model-invocation: true` stops the skill loading by itself. It does not stop Claude editing a file.** In check 6 Claude may still offer to add the TODO in its own way. Blocking that is a job for permissions (topic 3.4).
- **The count is Claude's.** `Total: N` is counted by the model from the rows. With a very long list a count can be wrong. The lesson teaches no way to compute it in the command, so this answer does not.
- **`TODO` anywhere on a line matches**, including inside a string. The starter data has no such line.
- **Ten prompts is a small test.** It shows the description works on these ten. The lesson names heavier tools (`claude plugin eval`, the `skill-creator` plugin) for measuring a trigger rate. They are Emerging and outside this exercise.

---

## Part B — Debug task: the test-results skills

### B.1 The three faults

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 1 | A vague description | `test-report`: `description: Helps with tests` | 1 |
| 2 | An injected command that can fail | `test-report`: `` !`cat test-results.txt` `` | 9 |
| 3 | A misspelled field name | `reset-results`: `disable_model_invocation: true` | 3 |

### B.2 Why each symptom appears

**Symptom 1 — listed, works by name, never triggers.** The skill is listed and `/test-report` gives a good report, so the path, the frontmatter and the body are all fine. What is left is the description. Before a skill is invoked, the description is the only part of it Claude can see. "Helps with tests" says neither what the skill does nor when to use it, and has none of the words the users typed: "test run", "failed", "report". It is the same kind of line as the guide's own bad examples, such as "Helps with documents". Claude has nothing to match the request against, so it answers in its own way.

**Symptom 2 — the abort when there is no results file.** `cat test-results.txt` exits with a non-zero code (1) when the file is missing. That exit code is general shell knowledge, not from this topic's sources. The tools-reference "Output limits" list of commands whose exit code 1 counts as a normal result includes `grep` but not `cat`, so the exception does not apply, and the failure aborts the whole invocation. The skills page says the error reads `Shell command failed for pattern "..."` and includes the command's output, which here is the `cat: ... No such file or directory` text.

**Symptom 3 — the "manual-only" skill that ran by itself.** The field is written `disable_model_invocation`, with underscores. The real field is `disable-model-invocation`, with hyphens. Unrecognized or misspelled fields are silently ignored, so there was no error and the skill is in the default case: Claude can invoke it and its description is in context. The description is a good one. It says what and when, and has the words "reset", "clear" and "clean up". So it matched "clean up the old test results" exactly as a good description should. The colleague never saw the fault because typing `/reset-results` works in both cases.

### B.3 The answer to the colleague (task 5)

The no-results instruction is in the body, and the body never reached Claude. The injected command runs before Claude sees any content. When it failed, the invocation was aborted at that point. An instruction cannot handle a failure that happens before the instruction is delivered.

### B.4 The fixes

Three lines change. Nothing else.

`test-report/SKILL.md`:

```yaml
---
name: test-report
description: Reports the latest test run with counts of passed and failed tests and the reason for each failure. Use when the user asks how the test run went, which tests failed, or wants a test report.
---

## Latest results

!`cat test-results.txt 2>/dev/null || true`
```

The `## Instructions` section stays as it was. This is still one changed line for the command fault: the `2>/dev/null || true` is added to the same line.

`reset-results/SKILL.md`:

```yaml
---
name: reset-results
description: Deletes the test results file so the next run starts clean. Use when the user wants to reset, clear or clean up old test results.
disable-model-invocation: true
---
```

The body stays as it was.

### B.5 The reasoning for each fix

**Fix 1: rewrite the description, and only the description.** It now has a "what" sentence and a "when" sentence, in the third person, with the words from the bug report: "test run", "failed", "test report". Your wording can differ. Judge it by the proof table in `debug.md`, not by matching this text. A tempting wrong fix is to rewrite the body. The body already worked when invoked by name, which is how you know it was not the cause. A second tempting wrong fix is to tell users to type `/test-report`. The colleague's note says Claude should use it whenever someone asks.

**Fix 2: append `2>/dev/null || true`.** Two parts, one line. `|| true` makes the command count as successful when the file is missing, so the invocation is not aborted. The skills page says stderr is merged into stdout and appears in the injected text. Without `2>/dev/null`, `cat: test-results.txt: No such file or directory` would be injected under "Latest results", and Claude could take that line for a result instead of replying `No test results found.`. With `2>/dev/null` the error text is thrown away, the section is empty, and the sentence already in the body takes over. A tempting wrong fix is to add more instructions to the body about missing files. They would never be read, for the reason in B.3.

An alternative that also works: keep `cat test-results.txt || true` and change the body condition to "If there are no PASS or FAIL lines above". That edits a second line, so the proof in `debug.md` still holds but the one-line-per-fault goal does not. The `2>/dev/null` form is the smaller change.

**Fix 3: hyphens in place of underscores.** With the field spelled correctly, Claude cannot invoke the skill and its description is no longer in context. The long description is now unused for triggering. You can leave it or shorten it. Leaving it is the smaller change. A tempting wrong fix is to make the description vague so that it stops matching. That lowers the chance. It does not remove it, and it leaves the misspelled line in the file looking like protection.

**What the fix does not do.** After fix 3, Claude may still offer to delete the file in its own way when asked to clean up. The field controls whether the skill loads. It is not a rule about deleting files. A rule that must hold every time belongs in a hook.

**How this fault should be caught next time.** No tool reports it: the frontmatter parses, so `claude plugin validate` has nothing to say about a field it does not know. The checks that catch it are reading each field name character by character against the docs list, and running a should-not-trigger prompt for every skill that is meant to be manual-only.

**What was not a fault.** Both `name` fields are valid. Both bodies ask for a fixed output and say which files not to touch. The `reset-results` description is well written. If you changed any of these, check that you did not change behaviour that was correct.

### B.6 If you found a different cause

Compare by behaviour, not by wording. Your fix is right if all three proofs in `debug.md` come out as stated and you changed one line per fault. Symptoms 1 and 3 depend on the model's decision, so judge them over the repeated runs the task asks for, not on one try.

---

## Part C (added 2026-11) — Exercise Part 2: the multi-file `todo-triage` skill

Reference answers, not the only correct ones. Judge yours by checks 8 to 12 in `exercise.md`. The content team has not run any of this code. Quality: learning prototype, not production.

### C.1 Reference `~/todo-work/.claude/skills/todo-triage/SKILL.md`

```yaml
---
name: todo-triage
description: Rates each TODO comment in the source code as High, Medium or Low priority, and counts TODO comments per file. Use when the user asks which TODOs to do first, what is most urgent, how to prioritise the TODOs, or how many TODOs each file has. Not for a plain list of open TODOs.
---

Answer one of two kinds of request. Do not change any file.

1. Counts per file ("how many per file"): run `python3 ${CLAUDE_SKILL_DIR}/scripts/todo_stats.py src` and reply with its output unchanged. Do not read the script. Do not read triage-rules.md.
2. Priorities ("which first", "most urgent"): if no line under "TODO lines" below contains `TODO`, reply with exactly `No TODO comments found.` Otherwise read [triage-rules.md](triage-rules.md), rate every line below, and reply in the shape that file gives.

## Additional resources

- Rating rules and the output shape for priorities: [triage-rules.md](triage-rules.md)

## TODO lines

!`grep -rn "TODO" src || true`
```

### C.2 Reference `triage-rules.md`

```markdown
# Triage rules

A TODO gets the highest rating that matches its note.

- High: the note contains `reject`, `error` or `missing`.
- Medium: the note contains `config`.
- Low: anything else.

## Output shape

1. First line, exactly: `TODO TRIAGE`
2. A table with the columns `File`, `Line`, `Rating`, `Note`, sorted High, then Medium, then Low.
3. Last line, exactly: `High: H, Medium: M, Low: L`, with the counts.
```

### C.3 Reference `scripts/todo_stats.py`

```python
"""Count TODO lines in the .py files under a folder."""
import os
import sys


def main():
    if len(sys.argv) != 2:
        print("usage: todo_stats.py <folder>", file=sys.stderr)
        return 2
    folder = sys.argv[1]
    if not os.path.isdir(folder):
        print(f"ERROR: folder not found: {folder}", file=sys.stderr)
        return 2
    found = []
    total = 0
    for root, _dirs, files in os.walk(folder):
        for name in files:
            if not name.endswith(".py"):
                continue
            path = os.path.join(root, name)
            with open(path, encoding="utf-8", errors="replace") as handle:
                count = sum(1 for line in handle if "TODO" in line)
            if count:
                found.append((path.replace(os.sep, "/"), count))
                total += count
    for path, count in sorted(found):
        print(f"{path}: {count}")
    print(f"TOTAL: {total}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

### C.4 Reference second table for `trigger-test.md`

The last two columns are yours to fill in. The content team has not run these prompts.

| # | Prompt | Should load | Loaded |
|---|---|---|---|
| 1 | How many TODOs are in each file? | todo-triage | |
| 2 | Which TODOs should we do first? | todo-triage | |
| 3 | What is the most urgent unfinished work in the code? | todo-triage | |
| 4 | List the open TODO comments. | todo-report | |
| 5 | Give me a TODO report. | todo-report | |
| 6 | What TODOs are left in this project? | todo-report | |

Row 3 avoids the word "triage" and sits close to the `todo-report` description, so it is the row most likely to fail. If it does, add "most urgent" or "unfinished and urgent" wording to the `todo-triage` description and keep "Not for a plain list" in place. Do not touch the prompt.

### C.5 What you should see

- Check 8: the four lines and `TOTAL: 4`. For `nosuch`, the error line on standard error, and `2` from `echo $?`.
- Check 10: counts unchanged from the script. A triage table with `TODO TRIAGE` on line 1, rows High, High, Medium, Low, and `High: 2, Medium: 1, Low: 1`.
- Check 11: `triage-rules.md` not read for the counts prompt, read for the priorities prompt. Claude Code may ask permission before it runs the script. Allow it once.

### C.6 The reasoning for each decision

**Why three files.** `SKILL.md` is level 2, loaded whenever the skill triggers, so it stays short: the two kinds of request and where to go for each. The rating rules and output shape are needed for only one of the two requests, so they sit in `triage-rules.md`, a level 3 file that costs nothing in a counts-only run. This is pattern 3 from the authoring guide, conditional details.

**Why the counting is a script.** Counting is exact work. A script gives the same answer every time. When Claude runs it, only the output enters context, not the code. Having Claude count lines itself would put all the lines in context and risk a wrong count.

**Why the body says "run" and "do not read".** The guide says to make execution intent explicit. "Run X" executes. "See X" reads it as reference. Without the second sentence, Claude may open the script to understand it, and that puts the code in context for nothing.

**Why `${CLAUDE_SKILL_DIR}`.** The skill is a project skill today. If the team moved it to a personal folder or a plugin, the script path would still resolve.

**Why the links go straight from `SKILL.md` and the rules file links to nothing.** The one-level-deep rule. With a chain, Claude may preview a file with `head -100` and miss the rest.

**Why no contents list in `triage-rules.md`.** It has about 15 lines, and the guide asks for one only above 100 lines.

**Why the rules and shape are not copied into `SKILL.md`.** Two copies drift apart, and `SKILL.md` would carry the rules in every run, which is the cost the split exists to avoid.

**Why the injected `grep` stays in `SKILL.md`.** The rating request needs the lines, and the injection gives the same data every time. It carries `|| true` for the reason in A.5: a missing `src` exits with 2 or more (general shell knowledge) and would abort. In a counts-only run the lines are loaded and not needed. For four TODOs that cost is trivial. With thousands it would not be, which is a reason to move the grep into a script in a larger repository.

**Why the description has "Not for a plain list of open TODOs".** The two skills overlap. A specific description is the lesson's first fix for a skill that triggers too often, and the line sends "list the TODOs" prompts to `todo-report`. The description of `todo-report` already says "Not for adding, editing or removing", and the overlap table is the test that the pair works together.

**Why the empty case is in `SKILL.md`.** It needs no rules file, so Claude should not have to read one to answer it.

**Why the script exits with 2 and prints to standard error.** A caller can tell an error from a result by the exit code. The folder is fixed to `src` in `SKILL.md`, so the error path is for direct use and for a missing folder.

### C.7 Known limits of this answer

- **"Do not read the rules file" is guidance.** Claude may still read it. Check 11 is an indirect sign over three runs, not proof. A rule that must hold every time belongs in a hook.
- **The script's output is trusted as printed.** Claude is asked to reply with it unchanged, and it may reword it. The test compares lines by eye.
- **Keyword ratings are crude.** `error` matches inside `terror` and `missing` matches in any note that uses the word. It is a learning prototype.
- **The overlap is real.** Two skills with close descriptions will sometimes both be candidates. A longer test than six prompts, or the heavier eval tools, would be needed to say how often.
- **The description budget.** Each extra skill adds a description to the listing on every turn. Three skills cost little. Fifty would not.
- **On the API this skill would not run as is.** The script would run in the container, but the injected `grep` and the path `src` belong to a Claude Code setting. This is not tested here.

---

## Part D (added 2026-11) — Exercise Part 3: `sdk_check.py`

### D.1 Reference `~/todo-work/sdk_check.py`

```python
import asyncio
import os
import sys

from claude_agent_sdk import query, ClaudeAgentOptions


async def main(skills):
    options = ClaudeAgentOptions(
        cwd=os.path.expanduser("~/todo-work"),
        setting_sources=["project"],
        skills=skills,
        allowed_tools=["Read"],
    )
    async for message in query(
        prompt="What TODO work is left in this project?", options=options
    ):
        print(message)


name = sys.argv[1] if len(sys.argv) > 1 else "none"
skills = [] if name == "none" else [name]
try:
    asyncio.run(main(skills))
except ValueError as error:
    print(error)
    sys.exit(1)
```

### D.2 What you should see

- `todo-report`: the first message is the `init` message and its `skills` array should show `todo-report`. The answer should follow the `TODO REPORT` shape if Claude invoked the skill.
- `none`: no skill may be invoked. Claude answers in its own way. The `init` message still lists the same skills as in the `todo-report` run, including bundled Claude Code skills, because it lists the same skills whether or not they are in your `skills` list. The `skills` option controls what Claude can invoke, and discovery is set by `setting_sources`. Write down what you see.
- `"todo-report:*"`: a `ValueError` (`Invalid skill name 'todo-report:*': ...`) printed by your handler, exit code 1, no model answer. The error is raised before the session starts. The page lists a bare `*` and a `:*` suffix as rejected. `todo-*` is not documented as rejected, so it is not used as the test.
- `setting_sources=[]`: the project is not searched, so `todo-report` is not found.

### D.3 The reasoning

**`setting_sources=["project"]`.** The skills live in `~/todo-work/.claude/skills/`, which is a project source. Setting it explicitly shows the dependence. Leaving the default would load user and project sources, which would also load your personal skills.

**`cwd` is `~/todo-work`, expanded in code.** `cwd` must be at or below the directory holding `.claude/skills/`. The tilde is not expanded by Python on its own, so `os.path.expanduser` is needed.

**`skills=[name]`.** A list of exact names limits what Claude can invoke. It also adds the skills to `allowedTools` automatically, so you did not add `"Skill"` to `allowed_tools`. If you had passed an explicit `tools` list, you would need to.

**`allowed_tools=["Read"]`.** It pre-approves reading and does not restrict other tools. A real agent needs a permission plan as well (topic 3.4).

**Catching `ValueError`.** The SDK rejects bad entries before the session starts. A clean message and a non-zero exit code are better than a traceback in a script that other people run.

**No wildcard handling in your code.** The SDK rejects the wildcard forms it documents (a bare `*`, a `:*` suffix). Handling them in your own code would hide the rule and add code that the SDK does not need.

**Not verified.** The shape of the printed messages and the sign-in method were not in this topic's sources.
