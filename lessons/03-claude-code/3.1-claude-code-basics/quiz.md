# 3.1 Quiz — Claude Code basics

10 questions, from easy to hard, plus 3 questions added in 2026-11 (questions 11 to 13). Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 10 out of 13, with questions 6 to 13 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Name the three phases Claude Code works through when you give it a task. What is the repetition of these phases called?

**2. (easy)** Give the command that checks the install worked, say where you must run it, and say what it prints.

**3. (easy)** For each of these built-in tools, say what it does and whether it asks for permission in Manual mode: `Read`, `Edit`, `Write`, `Bash`.

**4. (easy)** Match each command to what it does.

- a) `claude -p "query"`
- b) `claude -c`
- c) `/clear`
- d) `/context`

1. Starts a new conversation.
2. Shows what is using space in the context window.
3. Runs one query, prints the answer and exits.
4. Continues the most recent conversation in the current directory.

**5. (medium)** You are on a Mac. You ask Claude Code to find every use of a function name. The transcript shows `Bash` running `grep`. A colleague says the install must be broken, because the `Grep` tool is missing. Who is right, and why?

**6. (medium)** Your project has a `CLAUDE.md` with the line "Before running tests, run `source .venv/bin/activate`". You start `claude` from a terminal with no active environment. The pytest call still fails with "no module named pytest". Explain why the CLAUDE.md line does not help, and give the fix.

**7. (medium)** Name the four permission modes and say in one line what each does. Which key cycles through them? Which two does this lesson suggest for a first session, and why?

**8. (medium)** Rewrite this request so that it follows the lesson. Then name the two things you added that matter most.

```text
fix the date bug
```

Assume the facts are: reports show last month's date on the first day of a month; the code is in `report.py`, function `report_date`; tests run with `python -m pytest`.

**9. (hard)** During a session, Claude edited three files and ran a script that inserted rows into a shared database. You press `Esc` twice and rewind. What is restored and what is not? Give the three limits of checkpoints that the lesson states.

**10. (hard)** A team's `CLAUDE.md` contains the line "NEVER edit files in tests/". It has been strengthened three times, most recently with capital letters and "IMPORTANT". Claude still edits a test file now and then. Explain why adding emphasis does not solve this, using the lesson's two kinds of instruction. Say where the rule belongs. Then say what you can do today, with only what this lesson teaches, to catch a changed test file.

### Added 2026-11

**11. (medium)** Give three ways to enter plan mode. Say what the three options at the plan approval prompt are. You want to leave plan mode without approving the plan: what do you press, and why must you not press `Shift+Tab` first?

**12. (medium)** You type `/effort high` and nothing seems to change. Give three reasons this can happen. If several effort settings are present, name the order in which they win.

**13. (hard)** A colleague says two things. First: "The docs have a page called the explore-plan-code-commit workflow, so we should follow it exactly." Second: "Let's put `"effortLevel": "max"` in the project settings so everything gets maximum thinking." Respond to both. For the second, say what happens, what `max` is meant for, and which level suits everyday work with a clear scope.

---
---

## Answers

**1.** Gather context, take action, verify results. They blend together and repeat until the task is done. The repetition is the agentic loop. You can interrupt at any point. — Lesson 3.3.

**2.** `claude --version`, run in a **new** terminal. It prints a version number followed by `(Claude Code)`. If `claude` is not found, the install directory is not on your PATH. — Lesson section 5, part 1; mistake 10.

**3.** — Lesson 3.4.

- `Read` reads file contents. No permission needed.
- `Edit` makes a targeted edit to a file (an exact string replacement). Asks permission.
- `Write` creates a file or overwrites one. Asks permission.
- `Bash` runs a shell command. Asks permission.

The permission column describes Manual mode, for paths inside the working directory.

**4.** a-3, b-4, c-1, d-2. — Lesson section 6.

**5.** You are right. Nothing is broken. On macOS, Linux and WSL, `Glob` and `Grep` are not in the default tool set. Claude searches with the shell commands `find` and `grep` through the `Bash` tool, so searches appear as `Bash` calls. On Windows, `Glob` and `Grep` are in the default set. The correct name for the search step in your tool log is "Bash, running grep". A consequence worth knowing: a permission rule or hook written for `Grep` would not see these searches. — Lesson 3.5; mistake 4.

**6.** `Bash` runs each command in a separate process. If Claude runs `source .venv/bin/activate` as one command, the activation ends when that process ends. The next command, `python -m pytest`, starts in a fresh process without it. So an activate command inside one Bash call does not carry to the next call. The docs say to activate before launching. The fix is outside the session: exit, activate the environment in your terminal, then launch `claude` again. The CLAUDE.md line should be removed, because it sends Claude after a fix that does not carry over between calls. (`CLAUDE_ENV_FILE` and SessionStart hooks can persist variables. They are covered later.) — Lesson section 4 ("How three tools behave inside") and mistake 3.

**7.** — Lesson 3.6.

- Auto: a classifier reviews most actions and blocks risky ones.
- Manual: asks before file edits and shell commands.
- Accept edits: edits files and runs common filesystem commands such as `mkdir` and `mv` without asking; asks for other commands.
- Plan: explores and proposes a plan without editing source files.

`Shift+Tab` cycles through them. The lesson suggests Manual or Accept edits for a first session, because you then see each tool call before it runs, which is how you learn the tools. That is the content team's teaching choice, not a docs recommendation.

**8.** One good answer:

```text
reports show last month's date when they are generated on the first day of a month. look at report_date in report.py, write a failing test that reproduces it, then fix it. run python -m pytest after, and keep going until the tests pass. then show me the command you ran and its output.
```

The two additions that matter most: a **check** (a failing test that reproduces the bug, and the instruction to run the tests until they pass), and a request for **evidence** (the command and its output). Naming the symptom and the place to look also matters, because it saves correction rounds. Without a check, "looks done" is all Claude has. — Lesson 3.10, section 5 part 3; mistakes 1 and 2.

**9.** The three files are restored. The rows in the database stay. The three limits: checkpoints are separate from Git; they cover only file changes; they cannot undo remote actions such as changes to a database, an API call or a deployment. The lesson's advice is to keep remote systems out of reach in early sessions and to review each command before approving it. — Lesson 3.7; mistake 5.

**10.** Prompts, CLAUDE.md and skills are non-deterministic instructions: Claude decides whether to follow them. Hooks, deny rules and managed settings are deterministic: the harness enforces them. Capital letters do not move a line from the first kind to the second. The lesson says that if you keep adding emphasis to a CLAUDE.md line and Claude still misses it, the line belongs in a hook (topic 4.4). A long session can also lose early instructions through compaction, which is one more reason not to rely on wording.

What you can do today: use Manual mode and read each `Edit` and `Write` prompt, refusing any that targets a test file; and after the session, read the change yourself (with `git diff` if you use Git, or by comparing the test file with a copy you kept). That is review, not enforcement, but it catches the change before you accept the result. — Lesson section 7 (limits), mistake 8, and the daily routine in section 6.

### Answers added 2026-11

**11.** Any three of: press `Shift+Tab` during a session; prefix one prompt with `/plan`; start with `claude --permission-mode plan`; set `"permissions": {"defaultMode": "plan"}` in `.claude/settings.json`. The approval options are "Yes, and use auto mode" (it reads "Yes, auto-accept edits" if auto mode is unavailable), "Yes, manually approve edits", and "No, keep planning". To leave without approving, press `Esc` first, then `Shift+Tab`, because at the approval prompt `Shift+Tab` approves the plan and Claude starts editing. With no approval prompt open, `Shift+Tab` alone leaves plan mode. — Lesson 3.11; mistake 12.

**12.** Three reasons the sources support: `CLAUDE_CODE_EFFORT_LEVEL` is set in your shell and overrides `/effort`; your model does not support the level and fell back to the highest supported level at or below it; or an organisation default effort level applies (model-config mentions one). Not a reason: pressing `s` in the slider. That applies the level to this session only, so it does take effect now. It just does not persist into a new session. The order, first to last: `CLAUDE_CODE_EFFORT_LEVEL`, a level picked in the session (`/effort`, `/model`), the `--effort` flag, settings (`modelSettings` or `effortLevel`), the model default. — Lesson 3.12; mistake 14.

**13.** First: the routine's name is a name used in the course references listed in GAP_ANALYSIS (M6). It is not used on the official docs pages we opened. The docs describe the pieces (exploring prompts, plan mode, checks, PR review), but those pages do not name an "explore, plan, code, commit" workflow and show no dedicated commit recipe. So follow it as a sensible sequence, not as an official procedure, and do not search the docs for that name. Second: `effortLevel` does not accept `max`, so the value would be rejected. `max` is session-only unless it is set with `CLAUDE_CODE_EFFORT_LEVEL`. It is meant for hard problems worked without you, such as security vulnerabilities, and it may show diminishing returns and overthink, so test before adopting it broadly. It also costs more time and tokens. For everyday work with a clear scope the docs call `medium` plenty. Use `/effort high` for edge-case-heavy work such as a bug in code you did not write. — Lesson 3.12, section 4 (the routine and its limits) and mistake 15.
