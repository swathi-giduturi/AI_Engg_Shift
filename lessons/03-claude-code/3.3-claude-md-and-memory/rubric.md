# 3.3 Rubric — grade your own exercise

Use this on your five files from `exercise.md`: `CLAUDE.md`, `decisions.md`, `grade.py`, `run_test.sh` and `results.md`. If you did Part 2 (added 2026-11), also grade `playbook.md`, `rule_homes.py` and `survival_table.py` with the added items below. Grade them before you read `solution.md`. Be strict. For each item, point at the line in a file or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_claude_md.sh` prints `PASS` on every line | Run check 1 |
| M2 | `check_grader.sh` prints `PASS` on every line | Run check 2 |
| M3 | `run_test.sh` against the fake prints the five expected lines, in order | Run check 3, after removing the state folder |
| M4 | `decisions.md` has one row for each of the 13 notes, each with a decision and a reason | Count the rows |
| M5 | The two conditions differ only by the project CLAUDE.md | The `diff -r before after` output, kept in `results.md` |
| M6 | Every run uses the same six flags, including the same `--model` | Read the one place in `run_test.sh` where `claude` is called |
| M7 | Auto memory is turned off inside the script, and `--no-session-persistence` is on | Point at the `export` line and the flag |
| M8 | A run with a non-zero exit code is counted as failed and is not graded | Check 3 line `after target: 3 / 4 pass, 1 failed` |
| M9 | Neither prompt states the rule under test | Read the two prompts: no "log", no `get_logger`, no `print` |
| M10 | The result is written as counts for all four groups, not as "it works" | The four summary lines in `results.md` |
| M11 | No secret in any file: not the synthetic `FAKE-TOKEN-0000`, not an API key | Search your work folder for `FAKE-TOKEN` and for `ANTHROPIC_API_KEY`. Do not type any part of a real key into a search command, because that puts it in your shell history |
| M12 | The test repository and the fake test root are outside the learning workspace, and nothing above them has a CLAUDE.md | `ls` in each parent folder |
| M13 | The file was seen under "Memory files" in `/context all` before the real test | Your note of it in `results.md` |

### Part 2 must-haves (added 2026-11)

All of these must be met if you did Part 2.

| # | Item | How to prove it |
|---|---|---|
| M14 | `check_part2.sh` prints `PASS` on all 11 lines | Run check 5 |
| M15 | `rule_homes.py` and `survival_table.py` keep "called wrongly or bad input" (exit 2, nothing on standard output) apart from a normal result | Check lines 5c and 5e, and a run with a missing argument |
| M16 | `playbook.md` gives each of the four situations a different, correct control. `/clear` for the unrelated task and for two failed corrections, `/compact` with a focus for the same bloated task, `Esc` and `/rewind` for the wrong path | Read the table. `/compact` must not appear on the unrelated-task row |
| M17 | `playbook.md` says rewind is not version control, names at least one thing it cannot undo, and says to commit or stash in Git first | Point at the line |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Concrete lines | Every line in CLAUDE.md can be checked by a script or a glance. No advice, no adjectives such as "proper" or "good". It also holds no secret value, no one person's preference, no one-off task and no emphasis words |
| Q2 | The two questions applied | The file contains only what passes the docs' two questions ("Could it find this by reading the code? Would it actually go and look?"). N3, N4 and N8 are out, and each reason in `decisions.md` uses one of the two questions or names the line as not verifiable |
| Q3 | Right home for each note (you choose the destinations; `CLAUDE.local.md`, the prompt and a hook or deny rule are the options) | N9 goes to `CLAUDE.local.md` (or the user file), N12 to the prompt, and the secret value goes nowhere |
| Q4 | Enforcement named | N7 and N13 are recognised as rules a CLAUDE.md line cannot guarantee, and a deterministic control is named (hook, deny rule) |
| Q5 | No emphasis | No capitals for stress, no "IMPORTANT", no exclamation marks. The shouted notes were reworded, not copied |
| Q6 | Structure and length | Markdown headers and bullets, well under 40 lines, no two lines that contradict each other |
| Q7 | Grader design | The verdict is the exit code; "called wrongly" (2) is separate from "fail" (1); the control fails an empty reply |
| Q8 | Script is testable | `CLAUDE_BIN`, `RUNS` and `TEST_ROOT` come from the environment with defaults; the grader is found by full path |
| Q9 | Honest write-up | `results.md` says what was held constant, whether a user CLAUDE.md loaded, and at least two things the result does not show |
| Q10 | Result read correctly | If `before target` was already high, or the control dropped in "after", `results.md` says so and says what it means. No number was changed |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

### Part 2 quality items (added 2026-11)

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 6. This is a separate score, so it does not change the 20-point scale above.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Compact Instructions are concrete | 2 to 4 bullets, each naming something Claude can be asked back, such as a test name, a command, a decision or a file path. No bullet says "keep important things". They do not repeat what the root file already says |
| Q12 | Right home for must-persist rules | Every rule that must hold after compaction is in the project-root CLAUDE.md or an unscoped rule. A rule that cannot have exceptions also has a deny rule or hook named. None is left only in chat or only in a `paths:` rule |
| Q13 | Honest reading of a survival result | Counts are written as rates with the number of runs. The write-up says the test is small, names what it does not cover, and does not change a number that surprised you |

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own files. An honest list of gaps is worth more than a high score.

### Architecture

- Is anything in CLAUDE.md there to enforce, with no deterministic control named beside it? A line makes a behaviour more likely. It does not block anything.
- Does the project file hold something that belongs to one person (N9) or one week (N12)? The project file is shared and loads in every session.
- Do the two conditions differ in more than one thing? Look for a different prompt, a different model, a file other than CLAUDE.md, or `--safe-mode` or `--bare` used on one side.
- Is there a negative control, and is it a prompt the rule really should not affect?
- Could a CLAUDE.md above the test folder be loading in both conditions? Did you check your user file and write it down?
- Does the test depend on your terminal (an exported variable, the current directory) and not on the script?
- Is the grader a separate program from the runner, so it can be tested with fixed text at no cost?
- Did you test one rule and write as if you had tested the whole file?

### Code

- `$?` read after another command has run, or after a pipe into `jq`. It then holds the wrong exit code.
- A failed run graded as "did not follow the rule", or `graded` still equal to `RUNS` when a run failed.
- A relative path to `grade.py` that breaks after the `cd` into the test folder.
- The `cd` done once outside the loop, so later runs happen in the wrong folder, or no `cd` at all.
- The reply passed to the grader as an argument and not on standard input. Quotes and new lines in the reply then break the call.
- A `target` check that passes on the import line alone, or a `control` check that passes an empty reply.
- Decimal costs added with bash arithmetic.
- A summary line that does not match the required form, or a per-run line that starts with `before`, `after` or `estimated`.
- Counters not reset between groups, so a later group includes earlier passes.

### Security

- The synthetic secret value, or any real key, in CLAUDE.md, `decisions.md`, `results.md` or a script. A project CLAUDE.md goes into source control.
- N7 handled by a CLAUDE.md line only. One deletion of the only copy is costly, and a line works most of the time, not every time.
- A prompt that lets a scripted run create or edit files. Permissions for scripted runs are topic 3.4. Both prompts here ask for a text reply.
- Raw replies saved to a folder that is shared or committed. Here the data is synthetic, but a real reply can contain repository content.
- A personal `CLAUDE.local.md` not listed in `.gitignore`.
- Instructions in a parent or user file that you did not read. Every loaded file is in context, and a conflict is resolved arbitrarily.

### Performance (cost and speed)

- A CLAUDE.md with lines Claude could read from the code. Each line is in context in every session, and a longer file reduces adherence.
- Area-specific content pulled in with `@` imports in the belief that it saves context. Imports load together with the file.
- A run without `--max-turns` or `--max-budget-usd`. There is no turn limit by default.
- `RUNS` raised far above what the question needs, with no cost estimate first. Twenty runs here; multiply before you raise it.
- The budget cap treated as a guarantee. It is a client-side estimate and spend can pass it.
- No cost line, or a cost line that includes failed runs.
- Check 4 run before checks 1 to 3 pass. The free checks exist so that paid runs are not spent on finding script bugs.

### Gaps to look for in Part 2 (added 2026-11)

**Architecture (added 2026-11)**

- Is a rule that must hold after compaction living only in chat, a subdirectory CLAUDE.md or a `paths:` rule? Only the project-root CLAUDE.md and unscoped rules are re-read from disk.
- Does the playbook use `/compact` where `/clear` is right (an unrelated task), or send a third correction where it should clear?
- Is a never-event handled by a line only, with no deny rule or hook named?
- Does the survival test use a probe that triggers the `paths:` rule on every run, so it cannot show the fade?

**Code (added 2026-11)**

- `rule_homes.py` treats every file under `.claude/rules/` as root, or reads a `paths:` line from the body of the file and not the frontmatter.
- A phrase held by a root file and a scoped file is reported as `RISK`. It should be `OK`.
- `survival_table.py` compares rates with floating-point division, prints before it has checked the input, or lets a home with no `after` rows through.
- Exit code 2 mixed up with exit code 1, so a bad file looks like a lost rule.

**Security (added 2026-11)**

- Rewind used as the safety net for shell-made changes, with no Git commit or stash first.
- A deny rule needed for a costly action, but only a chat instruction or a CLAUDE.md line given.
- A secret or token pasted into a chat message to "remind" Claude. Chat lands in the session transcript. Use environment variables.
- A real survival run in a repository with real data. Use the synthetic copy.

**Performance (added 2026-11)**

- `/compact` run out of habit, or on a very long session without a focus. It is a large request, and the summary is lossy.
- Unrelated tasks left in one session, so every later turn re-reads them.
- A very large file or tool output repeatedly pulled into the window, until auto-compaction stops with an error.
- A Compact Instructions section so long that it adds to every session's context. Keep it to a few bullets.
- Filling a very large context window to get a compaction, when a small repository with large pasted files would do.

---

## 4. After grading

1. Fix every must-have gap and re-run checks 1 to 3.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
