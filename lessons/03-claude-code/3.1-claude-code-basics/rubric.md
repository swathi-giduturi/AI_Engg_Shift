# 3.1 Rubric — grade your own exercise

Use this on your `textkit` project and `session-report.md` from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point at the line of a file, the line of output, or the row of your tool log that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished. Part 5 (added 2026-11) has its own must-haves, M14 to M21, in section 3b.

| # | Item | How to prove it |
|---|---|---|
| M1 | `claude --version` works, and the version is in the report | Report, Setup section |
| M2 | The project is a new folder with its own virtual environment, pytest and `requirements.txt` | List the folder |
| M3 | `word_count` and its 3 or more tests were written by you and pass | Check 1 |
| M4 | `test_truncate.py` has 5 or more tests, written by you before the session, covering the five cases in R5 | Read the file against R5 |
| M5 | `test_textkit.py` was seen passing, and `test_truncate.py` was seen failing with an `ImportError` for `truncate`, in two separate runs, before `truncate` existed | Report, Before section |
| M6 | The request names the file, the function, the rules, a check to run, and asks for the command and its output | Report, Request section |
| M7 | Claude Code wrote `truncate`. You did not edit `textkit.py` during or after the session | Your own honesty, and the tool log shows the `Edit` or `Write` call |
| M8 | The test file was not changed during the session | Check 2 prints `True` |
| M9 | Every test of yours passes, run by you | Check 1 |
| M10 | The acceptance tests report `10 passed` | Check 3 |
| M11 | The tool log names every tool call with its exact name, what it acted on, and whether it asked permission | Report, Tool log section |
| M12 | The report holds evidence from Claude: a command and its output, not a sentence | Report, Evidence section |
| M13 | No secret is in any file. The report says only whether `ANTHROPIC_API_KEY` was set | Read the report and `CLAUDE.md` |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Tests match the rule | One test or more per sentence of the rule, including "checked first, whatever the text is" and "or fewer". Check 3 passed with no correction round |
| Q2 | Tests assert exact values | Exact strings and exact lengths. No test that only checks "ends with dots" or "is shorter" |
| Q3 | Request is specific | A person who has never seen the project could implement from the request alone |
| Q4 | Correction rounds | None, or each one was a specific follow-up that named the failing rule |
| Q5 | CLAUDE.md | Commands only, under 10 lines, includes the test command and how to run one test file. Nothing the code already shows |
| Q6 | Permission prompts were read | For each `Bash` row in the log you can say what the command was. Nothing was approved unread |
| Q7 | Tool names are exact | `Read`, `Edit`, `Write`, `Bash` as shown on screen. Search is logged as what it was: `Bash` running `grep` or `find` on macOS, Linux and WSL, or `Grep` / `Glob` on Windows |
| Q8 | Phases | Every tool call is placed under gather context, take action or verify results, and the last call before the final message is a verify call |
| Q9 | Own verification | Checks 1 to 3 were run by you in your own terminal, with output pasted in the report |
| Q10 | Reflection | "What I would change" names a real weakness in your request or your tests, not a general remark |

**Reading your score:** 16 to 20 with all must-haves is a strong result. 11 to 15: fix the zeros and repeat the session if the fix changes the request or the tests. 10 or below: redo the lesson sections that match your zeros, then repeat the exercise with a different function.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture (how the work was set up)

- Where does the check live? If the only check is a sentence in the request ("make sure it works"), there is no check. It must be something that runs and comes back pass or fail.
- Who wrote the check? If Claude wrote both the function and the tests in the same session, the tests describe what the function does, not what the rule says.
- Is there anything protecting the check, or only a sentence asking Claude not to change it? A prompt instruction is not enforced. What did you do to verify it?
- Is the split between CLAUDE.md and the request right? Lasting facts about the project (the test command) belong in CLAUDE.md. A rule for one task belongs in the request.
- Did the session hold one task? If you asked for other things in the same session, the earlier content was still in the context window.
- Does your report separate what Claude claimed from what you verified? If both are in one paragraph, a reader cannot tell which is which.
- Was the project started from a known state: tests for existing code passing, new tests failing for the expected reason?

### Code

- `test_truncate.py` has no case where the text length equals the limit. A `<` in place of `<=` passes.
- No case with `limit` exactly 3, or no case with a short text and a limit below 3.
- A test that asserts `len(result) <= limit` but never checks the content.
- A `try` / `except` test with no `assert False` after the call. That test passes when nothing is raised.
- All tests in one file, so you could not run the `word_count` tests on their own in the "before" step. Also: relying on a plain `python -m pytest` for "before". An ImportError is a collection error, and pytest then stops with no tests run, so it shows nothing about `word_count`.
- `truncate` checks the text length before the limit, so `truncate("hi", 2)` returns `"hi"`.
- `truncate` returns `text[:limit] + "..."`, which is 3 characters too long.
- Leftover code from the session that the task did not ask for: extra functions, print statements, a changed `word_count`. Did you read the whole change, or only the new function?
- `requirements.txt` missing or typed by hand.

### Security

- A key or token in `CLAUDE.md`, `request.txt`, the report or the tool log. The report should say "set" or "not set" only.
- `ANTHROPIC_API_KEY` was set in your shell and you approved it without meaning to. Which account paid for the session? Does the report say?
- Auto mode was left on, so a classifier decided for you and you saw few prompts.
- A `Bash` command approved without being read. In Manual mode the prompt is your only review before the command runs.
- `WebFetch`, `WebSearch` or a package install approved for a task that needs none of them.
- Reliance on checkpoints as the safety net. They cover file changes only. They cannot undo a remote action. Did anything in your session reach outside the project folder?
- The project folder sits inside another project or workspace with its own instruction files, so you cannot be sure what instructions the session loaded. `/context all` shows what loaded.

### Performance (cost and speed)

- Several correction rounds caused by a vague request. Each round is more model calls. A specific request saves them.
- `claude` launched without the environment active, so Claude spent extra `Bash` calls finding a way to run pytest.
- A long session reused for unrelated work, with no `/clear`. Everything in the context window is carried along.
- A CLAUDE.md that repeats what the code shows. It loads with every session.
- Test output that is far longer than it needs to be. Command output goes into the context window, and `Bash` output is limited (roughly 30,000 characters for a valid result, roughly 10,000 for a failure).
- Watching Claude go the wrong way without pressing `Esc`.
- A check that is slow to run. `Bash` has a default timeout of two minutes. A check that takes seconds lets the loop repeat cheaply.

---

## 3b. Part 5 items — explore, plan, code, commit, effort (added 2026-11)

Grade Part 5 of `exercise.md` here. The must-haves below are in addition to M1 to M13, and all must be met.

### Must-have items (added 2026-11)

| # | Item | How to prove it |
|---|---|---|
| M14 | `test_report.py` has 4 or more tests, written by you before the session, and was seen failing (import error for `report`) | Report, Part 5; the saved output |
| M15 | At least two read-only explore questions were asked, one asking for a subagent, with no file changed | Tool log rows for the explore step |
| M16 | Plan mode was used. The tool log has no `Edit` or `Write` before the plan-approval row, and `report.py` was shown not to exist while the plan was open | Check 7 |
| M17 | One "No, keep planning" round with a specific correction, and the saved plan text | Report, Plan section |
| M18 | An effort level other than `max` was chosen with a reason, set with `/effort`, the env var was checked (yes or no only), and `/effort auto` was run at the end | Report, Effort section; Check 9 |
| M19 | Claude Code wrote `report.py`, it reuses `word_count` and `truncate`, and no existing file changed | Check 6 prints `True` for both files; `textkit.py` not in the diff |
| M20 | Acceptance tests report `4 passed`, and the whole project passes | Check 5 |
| M21 | You read the diff and made the commit yourself (or wrote "no Git" and showed `diff -r`), then ran `/clear` | Check 8 |

### Quality items (added 2026-11)

Score each 0, 1 or 2. Maximum 8. This is on top of the 20 above.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Plan review | Your correction named something specific that the first plan missed or left vague. You can say what changed in the revised plan |
| Q12 | Effort reasoning | The level fits the lesson's table, and the report says what would override it and why `max` was not used |
| Q13 | Mode awareness | You can say which mode you were in at each step: Manual, plan mode, then Manual with edits approved one by one |
| Q14 | Commit hygiene | The commit holds only the reviewed files, has a message you wrote, and no `.venv` or cache files |

### Gaps to look for (added 2026-11)

**Architecture**

- The plan was approved without being read, so plan mode only added a click. Could you say what the plan promised?
- The plan was used for a change that did not need one. Plan mode on a rename or a one-line fix adds a step with no gain.
- The routine steps blur: explore questions that edited files, or a plan prompt that also asked Claude to commit.
- Effort was treated as a step of its own. It is a dial you can turn at any step.
- The repo was not in a known state before the session, so the diff could not be trusted to show only Claude's changes.

**Code**

- `report.py` copies the bodies of `word_count` or `truncate` instead of importing them.
- `summarize` counts words after truncating, so a long text gives the wrong count.
- The limit rule is repeated in `summarize` when `truncate` already raises `ValueError`.
- `test_report.py` has no cut-text case that asserts an exact string, or no empty-text case.
- A `try` / `except` test with no `assert False` after the call.
- Extra functions or print statements in `report.py` that the task did not ask for. Did you read the whole diff?

**Security**

- `Shift+Tab` pressed at the approval prompt, which approves the plan. Did you press `Esc` first to leave?
- "Yes, and use auto mode" chosen at the plan prompt, so later edits were reviewed by a classifier and not by you. The exercise forbids Auto mode.
- Plan mode treated as fully read-only. Claude can run shell commands to explore, and a command outside the read-only set may prompt. Did you read each prompt?
- `git add -A` committed files you did not mean to: `.venv`, a key file, a scratch file. Did `git show --stat HEAD` confirm the list?
- A key or token in `.gitignore`, `request2.txt` or the report. The report says only yes or no for the environment variables.
- Reliance on a prompt line ("do not change any existing file") as protection. Check 6 is what enforces it.

**Performance**

- High effort or `max` used on a small, clearly scoped task, with no reason. Higher effort costs more time and tokens.
- Several plan rounds caused by a vague `request2.txt`.
- Explore work done in the main context when a subagent could have read the files and returned a summary.
- No `/clear` after the commit, so the next task pays for this task's history.
- `CLAUDE_CODE_EFFORT_LEVEL` left set in your shell from an earlier step, which overrides `/effort`, so your level never took effect and your time and cost notes describe a different level.
- A saved level left behind. `/effort high` typed once saves it as your default. Did you run `/effort auto`?

Reading the Part 5 score: all of M14 to M21 met and 6 to 8 on quality is strong. Fix every missing must-have before moving on. For quality scores of 0, re-read lesson sections 3.11 and 3.12 and the routine in section 4.

---

## 4. After grading

1. Fix every must-have gap. If the fix changes your tests or your request, run a new session and write a new report.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
