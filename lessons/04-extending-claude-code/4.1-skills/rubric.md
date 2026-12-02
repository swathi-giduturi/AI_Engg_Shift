# 4.1 Rubric — grade your own exercise

Use this on your two skills and your `trigger-test.md` from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point at the line in a file or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | Both skills are project skills at `~/todo-work/.claude/skills/<name>/SKILL.md`. Nothing was added to `~/.claude/skills/` | List both folders |
| M2 | In both files the first `---` is on line 1 and the frontmatter parses | Check 1 |
| M3 | Every frontmatter field name matches the docs spelling exactly | Read each one character by character. No tool reports a misspelled field |
| M4 | `todo-report` is listed, and has neither `disable-model-invocation` nor `user-invocable` set | Check 2 and the file |
| M5 | The `todo-report` description says what the skill does and when to use it, in the third person | Underline the "what" part and the "when" part |
| M6 | The TODO lines arrive by dynamic context injection, using the given command | The `` !`...` `` line in the body |
| M7 | `/todo-report` gives `TODO REPORT`, a 4-row table and `Total: 4` | Check 3 |
| M8 | With `src` moved away, the invocation is not aborted and the answer is `No TODO comments found.` | Check 4 |
| M9 | `todo-add` has `disable-model-invocation: true`, with hyphens | The file, and check 6 three times |
| M10 | `/todo-add` with two arguments adds exactly one first line, changes nothing else, and ends with `TODO ADDED: <path>` | Check 5 |
| M11 | `/todo-add` on a missing file creates and changes nothing | Check 5, last part |
| M12 | `trigger-test.md` has at least 5 should-trigger and 5 should-not prompts, each with a recorded result, and each was run after `/clear` or in a fresh session | The file |
| M13 | The trigger test meets the pass mark: at least 4 of 5 trigger, and no should-not prompt triggers | The filled-in table |
| M14 | No secret in either skill file | Read both files |

### Must-have items for Part 2 (added 2026-11)

Required if you did Part 2 of `exercise.md`.

| # | Item | How to prove it |
|---|---|---|
| M15 | `todo-triage` is a project skill with exactly `SKILL.md`, `triage-rules.md` and `scripts/todo_stats.py` | Check 9 |
| M16 | The script prints the four expected lines for `src`, and for a missing folder prints the error to standard error and exits with 2, with no traceback | Check 8, and `echo $?` |
| M17 | `SKILL.md` is under 40 lines, links both the rules file directly, and the rules file links nowhere | `wc -l` and reading the files |
| M18 | The body says to run the script, with `${CLAUDE_SKILL_DIR}`, and not to read it | The file |
| M19 | The counts prompt gives the script output, and the priorities prompt gives `TODO TRIAGE`, the correct four ratings and `High: 2, Medium: 1, Low: 1` | Check 10 |
| M20 | Over three runs, `triage-rules.md` was not read for the counts prompt | Check 11, with your notes on what you saw |
| M21 | The overlap table has at least 3 prompts for each skill with the loaded skill recorded, and `todo-report` still meets its Part 1 pass mark | Check 12 |

Part 3 is optional. If you did it, the proof is the three runs in its checks, and a script that prints the wildcard error with exit code 1 and no traceback.

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Trigger words | The description holds words users naturally type, and at least 2 should-trigger prompts without the word "TODO" still triggered |
| Q2 | Key use case first | The first sentence of the description is enough by itself to tell what the skill is for |
| Q3 | Specific enough | The near-miss prompts did not trigger, including the request to add a TODO |
| Q4 | Description limits | At most 1,024 characters, no `<` or `>` |
| Q5 | Instructions near the top | The output shape and the "change no file" rule come before the injected output |
| Q6 | Empty case in the body | The body says exactly what to reply when there are no TODO lines, in addition to `\|\| true` on the command |
| Q7 | Short body | `todo-report` is under 30 lines and has no sentence that repeats another |
| Q8 | Arguments | `todo-add` uses indexed placeholders for the two values, and you tested a multi-word note in quotes |
| Q9 | With and without | `trigger-test.md` has one with-skill and one without-skill answer to the same prompt, and one sentence on the difference |
| Q10 | Honest record | Failed rows are recorded as failed, and any description change is shown as before, after and re-run result |

**Quality items for Part 2 (added 2026-11).** Score these only if you did Part 2. They add 8 points, so the maximum becomes 28.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Conditional loading | Detail the counts request does not need is in a file that was not read in that request, and you have notes from three runs |
| Q12 | Execution intent | Every bundled file is marked as run or read, in words, in `SKILL.md` |
| Q13 | Script quality | Standard library only, a clear exit code, errors to standard error, no traceback, and the output matches the spec to the character |
| Q14 | Overlap handling | The two descriptions do not compete: each says what it is not for, or the table shows they do not, and any failed row is recorded with a before, after and re-run |

**Reading your score:** with Part 1 only, 16 to 20 with all must-haves is a strong answer, 11 to 15 means fix the zeros and re-run the checks, and 10 or below means redo the lesson sections that match your zeros before moving on. With Part 2 included (maximum 28), the same bands are 22 to 28, 15 to 21, and 14 or below.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Is this one skill doing two jobs? If you cannot state its trigger in one sentence, it should be split. Reporting and adding are separate skills for that reason.
- Is any of the procedure in a CLAUDE.md? It is needed only sometimes, so it belongs in a skill. CLAUDE.md costs context in every session.
- Is a skill in the wrong location? A team skill in your personal folder reaches nobody else. A personal habit in the project folder is pushed onto everyone.
- Does one of your names collide with a personal skill you already have? Personal wins over project, so yours would hide the team's.
- Are you relying on "Do not change any file" as if it were enforced? A skill is guidance. A rule that must hold every time belongs in a hook (topic 4.4).
- Does the skill that changes a file depend on its description being vague to stay manual? Only `disable-model-invocation: true` does that job.
- Does `todo-report` ask Claude to find the TODO lines itself? Then each run may search differently. The injected command gives the same data every time.
- (added 2026-11) Is the detail that only some requests need still inside `SKILL.md`? It then loads on every trigger. Move it to a linked file (conditional details).
- (added 2026-11) Do the bundled files link to each other? Claude may preview a nested file with `head -100` and miss the rest. Link everything from `SKILL.md`, one level deep.
- (added 2026-11) Do two skills have overlapping descriptions with no "not for" line and no test showing which one loads?
- (added 2026-11) In Part 3: did you assume the SDK finds skills without `setting_sources` and `cwd` pointing at `.claude/skills/`? There is no API to register a skill.

### Code

- A blank line or a comment above the first `---`. The frontmatter is then not read, and the skill works by name but never by itself.
- A field with underscores or a typo: `disable_model_invocation`, `discription`, `user-invokable`. It is ignored with no error.
- A description in the first person ("I can list your TODOs") or one that says what but not when.
- A `name` with capitals, spaces or anything other than lowercase letters, numbers and hyphens.
- The injected command with no `|| true`, and an empty-case sentence in the body that can never be read.
- `|| true` present, and no sentence in the body for the empty case. Claude then has to guess.
- `$ARGUMENTS` used where two separate values are needed, so the path and the note cannot be told apart.
- `$1` and `$2` used for the two arguments. Positions count from 0.
- The missing-file rule placed after the edit step.
- No fixed first and last line in the output, so you cannot tell whether an answer followed the skill.
- (added 2026-11) Script intent not stated: the body does not say run or read, so Claude may open the script.
- (added 2026-11) A hardcoded path to the script instead of `${CLAUDE_SKILL_DIR}`, which breaks when the skill moves.
- (added 2026-11) A script that prints a Python traceback on a missing folder, or exits 0 on an error.
- (added 2026-11) A reference file over 100 lines with no contents list.
- (added 2026-11) A vague file name such as `doc2.md`, or backslashes in paths.
- (added 2026-11) In Part 3: a wildcard in the `skills` list, or an explicit `tools` list with no `"Skill"` in it.

### Security

- Any key, token, password or internal address in a skill file. Project skills are committed.
- An injected command that reads outside `src`, or that does more than read. Injected commands run automatically on every invocation, before Claude or you see anything.
- A skill with a side effect that Claude can invoke by itself. Check 6 is the proof, and the proof must be repeated, because one run shows little.
- An `allowed-tools` line added to save a permission prompt on a skill that edits files. The prompt is a check. Also remember that `allowed-tools` adds approvals and does not restrict other tools.
- A skill copied from somewhere else and used without reading its injected commands first.
- Treating the manual-only setting as a block on the action. Claude may still offer to make the same edit in its own way.
- (added 2026-11) A script that reads outside its folder, writes files, or uses the network. Read every bundled file in a shared skill, not only `SKILL.md`.
- (added 2026-11) A key or token in `sdk_check.py` or in any bundled file. The SDK reads its credentials from where its docs say.
- (added 2026-11) `allowed_tools` treated as a fence. It pre-approves and does not restrict other tools.
- (added 2026-11) Assuming a skill uploaded to the API, or one in Claude Code, exists on the other surfaces. Custom skills do not sync, and skills are not covered by zero data retention.

### Performance (cost and context)

- A long description. Every description is in context on every turn, and all descriptions share a budget of 1% of the context window. When it overflows, descriptions are dropped, least-invoked first.
- Key trigger words at the end of the description, where a cap would cut them first.
- A long body with the instructions at the bottom. After auto-compaction only the first 5,000 tokens of a skill are kept.
- An injected command with unbounded output. Its whole output enters the conversation as part of one message and stays there.
- Detail in `SKILL.md` that is needed only sometimes. In a larger skill it would move to a supporting file, with `SKILL.md` kept under 500 lines.
- All trigger prompts run in one session. Besides giving wrong results, the session carries the invoked skill content on every later turn.
- A `todo-add` description written at length for triggering. With `disable-model-invocation: true` it is not in context, so the effort is wasted.
- (added 2026-11) Counting or other exact work done by the model reading lines, where a script would put only its output in context.
- (added 2026-11) A script that Claude reads instead of runs. Its whole code then enters context.
- (added 2026-11) A third skill description added to the listing without checking that the first two still trigger.
- (added 2026-11) A `SKILL.md` near 500 lines because "bundled files are free". A loaded body competes with the conversation, and bundled files are free only until read.
- (added 2026-11) The injected `grep` loaded in a run that needs only counts. Harmless for four lines. In a large repository, move it into a script.

---

## 4. After grading

1. Fix every must-have gap and re-run the check that proves it.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
