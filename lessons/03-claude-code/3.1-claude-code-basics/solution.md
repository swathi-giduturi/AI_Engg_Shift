Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 3.1 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your files can look different and still be right. What matters is that your work passes the checks in `exercise.md`, and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

One limit applies to this whole file. The content team did not run Claude Code, so nothing here is a real transcript. Where a tool sequence is shown, it is an expectation built from the lesson, and your session may differ. Your own tool log is the true record.

---

## Part A — Exercise: you write the check, Claude Code makes it pass

### A.1 `textkit.py` before the session (written by you)

```python
"""Small text utilities. Learning prototype."""


def word_count(text):
    """Return the number of whitespace-separated words in text."""
    return len(text.split())
```

**Why this way.** `split()` with no argument splits on any run of whitespace and drops empty pieces. That gives all three parts of the rule at once: extra spaces do not count, and empty text gives an empty list, so 0.

### A.2 `test_textkit.py` (written by you)

```python
from textkit import word_count


def test_counts_words_separated_by_single_spaces():
    assert word_count("one two three") == 3


def test_extra_spaces_do_not_count():
    assert word_count("  one   two ") == 2


def test_empty_text_has_no_words():
    assert word_count("") == 0
```

**Why this way.** One test per sentence of the rule. Each asserts an exact number, so a wrong implementation cannot pass by accident.

### A.3 `test_truncate.py` (written by you, before `truncate` exists)

```python
from textkit import truncate


def test_text_shorter_than_limit_is_unchanged():
    assert truncate("hello", 10) == "hello"


def test_text_exactly_at_limit_is_unchanged():
    assert truncate("hello", 5) == "hello"


def test_long_text_is_cut_and_marked():
    assert truncate("hello world", 8) == "hello..."


def test_truncated_result_is_exactly_limit_long():
    assert len(truncate("a" * 50, 10)) == 10


def test_limit_of_three_gives_only_dots():
    assert truncate("abcdef", 3) == "..."


def test_limit_below_three_is_rejected():
    try:
        truncate("hello", 2)
    except ValueError:
        return
    assert False, "expected ValueError"


def test_limit_below_three_is_rejected_even_for_short_text():
    try:
        truncate("hi", 2)
    except ValueError:
        return
    assert False, "expected ValueError"
```

**Why each test is there**

| Test | Rule it pins down | What slips through without it |
|---|---|---|
| shorter than limit | Rule 2 | A function that always cuts |
| exactly at limit | Rule 2, the boundary: "`limit` characters **or fewer**" | A function that uses `<` where the rule says `<=`, and turns `"hello"` into `"he..."` |
| cut and marked, exact string | Rule 3 | A function that cuts at `limit` and then adds dots, giving a result 3 characters too long |
| exactly `limit` long | Rule 3, stated a second way | The same fault, on a different input |
| limit of three | Rule 3 at its smallest legal limit | A function that rejects `limit == 3` when only `limit < 3` is illegal |
| limit below three | Rule 1 | No error at all |
| below three, short text | Rule 1: "checked first, whatever the text is" | A function that returns `"hi"` because it checked the length before the limit |

The last row is the one most people leave out. `truncate("hi", 2)` looks harmless, because the text fits. The rule says the limit check comes first. If your own tests had no such case and acceptance test 10 failed, you have just seen why the quality of the check decides the quality of the result. Claude can only work towards the check it is given.

**Why a separate file.** With `truncate` in its own test file, you can run each file on its own. `python -m pytest test_textkit.py` shows the old behaviour is intact, and `python -m pytest test_truncate.py` shows the new check is red for the expected reason. If all tests shared one file, you could not run the old tests alone, and the failed import would stop that whole file from loading. Note that a plain `python -m pytest` does not give you this view: the import error is a collection error, and pytest stops without running any test (see A.4).

### A.4 The "Before" output (requirement R6)

Run the two files separately.

- `python -m pytest test_textkit.py`: expect the three `word_count` tests reported as passed.
- `python -m pytest test_truncate.py`: expect an error while pytest collects the file, with text along the lines of `ImportError: cannot import name 'truncate' from 'textkit'`. No test in that file runs.

If you run a plain `python -m pytest` instead, expect the same ImportError, plus a line along the lines of `Interrupted: 1 error during collection`, and no tests run at all, including the `word_count` tests. The source of pytest stops the run on a collection error unless you pass `--continue-on-collection-errors` (`resources.md` fact 29). The exact "Interrupted" terminal text is not shown on a pytest docs page we opened, so it is the content team's expectation. The exact summary wording also depends on your pytest version, so we do not quote it. What matters is that the run is not green, and that the reason is the missing function, not a typing mistake in your test file. Read the error before you move on.

### A.5 `CLAUDE.md` (written by you)

```markdown
# Commands
- Install: python3 -m pip install -r requirements.txt
- Run all tests: python -m pytest
- Run one test file: python -m pytest test_truncate.py
```

**Why this way.** Commands only. Claude can read `textkit.py` for itself, so describing the code here would repeat what the repository already shows. Claude cannot reliably guess how this project runs its tests, so that is what goes in. There is no "activate the environment" line, because an activate command inside one `Bash` call does not carry to the next call: each `Bash` command runs in a separate process. The docs say to activate before launching, so activation is your job, before you launch. (`CLAUDE_ENV_FILE` and SessionStart hooks can persist environment variables. They are covered later.)

There is also no "never change the tests" line. That is a rule for this one task, so it belongs in the request. Even there it is only an instruction, and Claude decides whether to follow it. Check 2 is what enforces it.

### A.6 `request.txt`

```text
add a function truncate(text, limit) to textkit.py. rules, in this order: 1) if limit is less than 3, raise ValueError, whatever the text is. 2) otherwise, if the text has limit characters or fewer, return it unchanged. 3) otherwise return the first limit minus 3 characters followed by three dots, so the result is exactly limit characters long. the tests are already written in test_truncate.py. do not change any test file. run python -m pytest after, and keep going until the tests pass. then show me the command you ran and its output.
```

**Why each part is there**

| Part | Reason |
|---|---|
| File and function named | Nothing to guess. Specific prompts save correction rounds. |
| The three rules, in order | The behaviour is stated in the request, not only implied by the tests. If the tests and the rules disagree, you want Claude to notice. |
| "the tests are already written in ..." | Tells Claude where the check is, so that it reads it and does not write a second, weaker one. |
| "do not change any test file" | Protects the check. Not enforced, so check 2 exists. |
| "run python -m pytest after, and keep going until the tests pass" | Gives Claude the check and tells it to loop on it. |
| "show me the command you ran and its output" | Evidence. "All tests pass" on its own tells you very little. |

This follows the two patterns the lesson took from the best-practices page: a specific request, and a check line.

### A.7 The function Claude should arrive at

Your session's wording will differ. Any implementation that passes checks 1 and 3 is correct. One that does:

```python
def truncate(text, limit):
    """Shorten text to at most limit characters, marking a cut with three dots."""
    if limit < 3:
        raise ValueError(f"limit must be at least 3, got {limit}")
    if len(text) <= limit:
        return text
    return text[:limit - 3] + "..."
```

When you read the change, compare it with the three rules line by line. The order of the two `if` statements is rule 1's "checked first".

### A.8 What the tool log is likely to hold

An expectation for a Mac in Manual mode, not a transcript:

| Order | Tool name | Acted on | Asked permission? | Phase |
|---|---|---|---|---|
| 1 | `Read` | `textkit.py` | No | Gather context |
| 2 | `Read` | `test_truncate.py` | No | Gather context |
| 3 | `Edit` | `textkit.py` (adds `truncate`) | Yes | Take action |
| 4 | `Bash` | `python -m pytest` | Yes | Verify results |

Things that are also correct if your log shows them:

- A `Bash` call near the start that lists or searches files (`ls`, `find`, `grep`). On macOS, Linux and WSL, search runs through `Bash`, because `Glob` and `Grep` are not in the default tool set. On Windows the same step shows as `Glob` or `Grep`.
- `Write` in place of `Edit`. `Write` creates or overwrites a whole file. `Edit` replaces one exact string. For adding a function to an existing file, `Edit` is the likelier choice.
- A second `Edit` and a second `Bash` call, if the first test run failed. That is the loop repeating, and it is the system working as designed.
- Task-list tools such as `TaskCreate`. Per the tools-reference page, they are available by default only on Opus 4.7, Sonnet 4.6, Haiku 4.5 and earlier models (`resources.md` fact 5).

Things that would be a finding to write in your report:

- An `Edit` or `Write` aimed at `test_truncate.py`. You should have refused it.
- No `Bash` call running pytest. Then the final message is a claim, not evidence.
- `WebFetch`, `WebSearch` or an install command. Nothing in this task needs them.

### A.9 Reasoning for the four checks

- **Check 1** repeats Claude's own check in your terminal. It costs nothing, and it removes the need to trust the report.
- **Check 2** exists because the request's "do not change any test file" is a prompt instruction. Prompts and CLAUDE.md are non-deterministic: Claude decides whether to follow them. Only the harness can enforce a rule (hooks, deny rules), and those come in topics 3.4 and 4.4. Until then you verify by comparing.
- **Check 3** tests the check itself. If Claude's function passes your tests and fails the acceptance tests, the function is not at fault for the gap. Your tests allowed it. The repair goes into `test_truncate.py` first, and only then back to Claude with a specific follow-up.
- **Check 4** is the outcome of the topic: a change from request to checked result, with each tool named, written so that another person can follow it.

### A.10 A good "What I would change" entry

Examples of honest entries:

- "My first tests had no `truncate('hi', 2)` case. Acceptance test 10 caught it. I now write one test per sentence of the rule, and I underline words like 'first' and 'or fewer'."
- "My request did not say the rules were in order. Claude asked which check came first." (If it used `AskUserQuestion`, that goes in your tool log too.)
- "I approved the pytest command four times. A permission rule for that command would remove the prompts. That is topic 3.4."

### A.11 Part 5 reference: explore, plan, code, commit (added 2026-11)

Reminder: nothing here is a real transcript. The tool sequences are expectations built from the lesson. The four-step routine is the content team's composition, not a docs procedure.

**`test_report.py` (written by you, before the session)**

```python
from report import summarize


def test_short_text_is_not_cut():
    assert summarize("one two", 20) == "2 words: one two"


def test_long_text_is_cut_and_counted_on_the_full_text():
    assert summarize("one two three four five six", 12) == "6 words: one two t..."


def test_empty_text():
    assert summarize("", 10) == "0 words: "


def test_limit_below_three_is_rejected():
    try:
        summarize("hello", 2)
    except ValueError:
        return
    assert False, "expected ValueError"
```

Why this way: the second test pins the one thing a careless version gets wrong. The word count is of the full text, not the cut text. A version that counted words after truncating would say 3 words and fail. Exact strings again, and the `try` test ends with `assert False`.

**`request2.txt`**

```text
add report.py with a function summarize(text, limit=20) that returns the word count of text, then " words: ", then the text cut by truncate. reuse word_count and truncate from textkit.py, do not copy them. a limit below 3 must raise ValueError, as truncate does. the tests are already written in test_report.py. do not change any existing file. first give me a plan: list the files you will touch and the commands you will run. after the change, run python -m pytest, keep going until the tests pass, then show me the command you ran and its output.
```

Why each part: the rules and the reuse are stated so there is nothing to guess. The check is named. "Do not change any existing file" is a prompt instruction, so it is not enforced. Check 6 enforces it by looking. The plan request makes the plan list files and commands, which is what you review.

**Explore (R16).** Two good questions: `explain how truncate and word_count are used in this project`, and `use a subagent to investigate how the tests in test_truncate.py are organised and report a summary`. Expect `Read` and perhaps `Bash` (search runs through `Bash` on macOS, Linux and WSL). The `Agent` tool may or may not appear, and the subagent question is optional. No `Edit` or `Write`. Why: explore is read-only. A subagent keeps noisy output out of your way, but it costs extra tokens. The best-practices page lists "use subagents to protect your context window" under "What you can stop doing", and keeps subagents for parallel work, noisy output and independent review. On a project this small, skipping the subagent is a fine choice.

**Effort (R17).** A strong choice is `medium`, which the docs call plenty for everyday feature work with a clear scope. This feature is small, has a written check and is clearly scoped. `high` is also defensible if you explain it, for example "I wanted extra edge-case checking". `low` is defensible for a trivial task but weaker here, because the plan has to be read and reasoned about. `max` is not allowed: it is for hard unattended problems, it may overthink, and the `effortLevel` key does not accept it. Record the reasoning, the model that `/model` showed, and `/effort auto` at the end. If `CLAUDE_CODE_EFFORT_LEVEL` was set in your shell, it would override your `/effort` setting, so a good report says whether it was set.

**Plan (R18).** Expected: while plan mode is on, `Read` and maybe `Bash` calls, then `ExitPlanMode` presenting a plan that lists `report.py` and the test command. Your second-terminal `ls` shows no `report.py`. A good correction for "No, keep planning" is specific, for example: `state that report.py will import word_count and truncate from textkit, and that no existing file changes`. The revised plan should now say so. If the first plan was already complete, ask for something real, such as the exact command and what a failure would look like. Then choose "Yes, manually approve edits", so that you read each edit.

Do not press `Shift+Tab` at the approval prompt to leave. It approves the plan. `Esc` first.

**A.8-style tool log for Part 5**

| Order | Tool name | Acted on | Asked permission? | Phase |
|---|---|---|---|---|
| 1 | `Read` | `textkit.py` | No | Explore |
| 2 | `Read` | `test_report.py` | No | Explore |
| 3 | `ExitPlanMode` | the plan | Yes | Plan (approval row) |
| 4 | `Write` | `report.py` | Yes | Code |
| 5 | `Bash` | `python -m pytest` | Yes | Code, verify |

`Write` is the likelier tool here, because the file is new. `Edit` replaces text in an existing file. Extra `Bash` search calls, an `Agent` call, or a second edit and test run after a failure are all fine. A finding to write down: any `Edit` or `Write` before the approval row, or an edit aimed at an existing file.

**The function**

```python
"""Summaries built from textkit. Learning prototype."""
from textkit import truncate, word_count


def summarize(text, limit=20):
    """Return 'N words: ' followed by the text cut to limit characters."""
    return f"{word_count(text)} words: {truncate(text, limit)}"
```

Why this way: `ValueError` for a small limit comes from `truncate`, so `summarize` does not repeat the rule. Any version that passes check 5 is correct.

**Commit (R20).** Read the diff: expect two new files, `report.py` and `test_report.py`, and no other change. Then `git add -A`, `git diff --staged --stat`, `git commit -m "Add summarize built on word_count and truncate"`. Then `/clear`. Why you commit and not Claude: reading the diff and committing is your acceptance decision. The docs describe Claude making pull requests and advise reviewing them and asking it to highlight risks. This lesson's advice to commit yourself is the content team's. `/clear` is for the next, unrelated task.

**Reasoning for checks 5 to 9**

- **Check 5** tests your check again, as in check 3. If an acceptance test fails, add the missing test to `test_report.py` first.
- **Check 6** exists because "do not change any existing file" is a prompt instruction. Only comparison catches a change.
- **Check 7** proves the point of plan mode: edits stay blocked until approval, so the review comes before the edit.
- **Check 8** proves the commit holds what you reviewed.
- **Check 9** checks that you can explain the setting, including precedence: `CLAUDE_CODE_EFFORT_LEVEL`, then a level picked in the session, then `--effort`, then settings, then the model default.

**Honest "What I would change" entries for Part 5**

- "My first plan correction was vague. 'Be more careful' gave nothing to check. A specific correction changed the plan."
- "I forgot to check the effort environment variable. `/effort` would have been overridden."
- "I would skip plan mode for a one-line fix or a rename. For a new file with a reuse rule it was worth it."

---

## Part B — Debug task: the notes-project starter kit

### B.1 The three faults

| # | Symptom | Cause | Where | Lesson mistake |
|---|---|---|---|---|
| 1 | The `Bash` call to pytest fails with "no module named pytest", although the tests run in the colleague's usual terminal | `claude` is launched without the virtual environment active. The kit tries to cover this with an instruction to Claude, but an activate command inside one Bash call does not carry to the next call | `start.sh` has no activation before `claude`. `CLAUDE.md` line 2 tells Claude to run `source .venv/bin/activate` | 3 — Starting `claude` without activating the virtual environment |
| 2 | No browser login, a key approval prompt, and unplanned usage on the team's Console account | The script sets `ANTHROPIC_API_KEY`, so the login prompt is skipped once the key is approved | `start.sh`, the `export ANTHROPIC_API_KEY=...` line | 9 — Surprise billing from a leftover API key |
| 3 | "Fixed. All tests pass", with no test command in the transcript, or with the same 2 tests that passed before | The request names the symptom and the place, but gives no check for this bug and asks for no evidence. The two existing tests do not touch the bug | `start.sh`, the prompt passed to `claude` | 1 — Accepting "done" without evidence |

### B.2 Fault 1 in detail

**Why it happens.** Claude's `Bash` commands start from the environment that `claude` was launched in. A new terminal has no active virtual environment, so `python -m pytest` there does not find pytest. The colleague's usual terminal already had the environment active, which is why the kit "worked on my machine".

**Why the CLAUDE.md line does not save it.** `Bash` runs each command in a separate process. When Claude runs `source .venv/bin/activate` as one command, the activation ends with that process. The next command, `python -m pytest`, starts fresh. Check B in `debug.md` showed the same thing with `bash -c`: the second command printed a path inside `.venv`, and the third printed the path from outside it, as if the second had never run.

The line does harm as well. It sends Claude after a fix that does not carry over between calls, and each attempt is a paid tool call. The docs say to activate before launching. (`CLAUDE_ENV_FILE` and SessionStart hooks can persist variables. They are covered later.) That is the "several extra calls" in the symptom.

**The fix.** Activate in the script, before `claude`, and delete the misleading line from `CLAUDE.md`.

### B.3 Fault 2 in detail

**Why it happens.** If `ANTHROPIC_API_KEY` is set and you approve the key when asked, the login prompt is skipped. The script sets the variable for the `claude` process on every run. A person with a subscription clicks "yes" to get on with the work, and the session runs on the key's account.

**Why it is hard to spot.** The `export` is inside the script. It affects the script's own process and the `claude` started from it, not the terminal you typed `bash start.sh` in. So checking your own shell for the variable afterwards shows nothing. You find this fault by reading the script, or by reading what the login screen reports.

**The fix.** Delete the `export` line and its comment. The kit should not decide which account pays. Each person logs in the first time, and can switch with `/login`. If your own shell still has the variable from topic 1.6, decide on purpose when Claude Code asks about the key.

There is a second reason to delete it. A script that copies a team key into every session puts that key within reach of every command the session runs. Keep keys out of kits.

### B.4 Fault 3 in detail

**Why it happens.** The request is specific about the symptom and the place. That part is good. It has no check, so "looks done" is all Claude has. Even when Claude does run the tests, the two existing tests pass with the bug present. You saw this in check A: `2 passed` and `search_notes('Release')` returning `[]` at the same time. A green run of tests that never touch the bug proves nothing about the bug.

**The fix.** Ask for a failing test that reproduces the bug first, then the fix, then the test run, then the evidence. This is the shape of the docs' own example: "write a failing test that reproduces it, then fix it".

### B.5 The fixed kit

`start.sh`:

```bash
#!/bin/bash
# start.sh - start a Claude Code session on the notes project and fix the search bug.
# Run it from the project folder:  bash start.sh

# Activate first: every Bash command Claude runs starts from this environment.
source .venv/bin/activate

claude "searching the notes for a word typed with a capital letter finds nothing, although the notes contain that word. look at search_notes in notes.py, write a failing test in test_notes.py that reproduces it, then fix it. run python -m pytest after, and keep going until the tests pass. then show me the command you ran and its output."
```

`CLAUDE.md`:

```markdown
# Commands
- Run all tests: python -m pytest
- Run one test file: python -m pytest test_notes.py
```

`notes.py` and `test_notes.py` are unchanged by you. Claude changes them in the session.

**Proof against the table in `debug.md`**

| Fault | What is now true |
|---|---|
| 1 | A fresh terminal running `bash start.sh` activates the environment before `claude` starts, so the first `Bash` call finds pytest. No file asks Claude to activate anything. |
| 2 | No line sets, copies or mentions a key, so the first-run login screen lets you choose your own account. |
| 3 | The request asks for a test that fails for this bug, tells Claude to run the tests until they pass, and asks for the command and its output. |

### B.6 What a correct session leaves behind (optional paid step)

Expect the fix in `notes.py` to compare the word in lower case as well, for example:

```python
        if word.lower() in text:
```

Expect a new test in `test_notes.py` along these lines:

```python
def test_finds_a_word_typed_with_a_capital_letter():
    assert search_notes("Release") == [1, 3]
```

Your own run of `python -m pytest` should then report 3 passed (more if Claude added more tests), and `search_notes('Release')` should print `[1, 3]`.

One thing to look for in the transcript: did the new test fail before the fix? The request said "write a failing test". If the transcript shows the test written and the fix applied with only one test run at the end, you have a passing test but no proof it ever failed. A follow-up such as "show me the test failing against the old code" is reasonable. A prompt line is the loosest form of check. Stricter forms exist (`/goal`, a `Stop` hook, `/code-review`), and later topics cover them.

### B.7 Things that look like faults and are not

- **`claude "task"`.** Starting an interactive session with a first prompt is a normal command.
- **The prompt is in lower case with no formatting.** So are the docs' examples. Being specific matters. Style does not.
- **The request does not name `test_notes.py` in the original.** That is part of fault 3, not a separate fault.
- **`CLAUDE.md` is short.** Short is correct. The problem was one line that could not work, not the length.
- **The bug in `notes.py`.** That is the task, not a kit fault. You were told not to fix it by hand, because the point is to see whether the kit can get it fixed and proved.

### B.8 Bonus fault 4 — a pinned effort level (added 2026-11)

| # | Symptom | Cause | Where | Lesson mistake |
|---|---|---|---|---|
| 4 | `/effort high` is accepted, but Claude's behaviour does not change | `start.sh` exports `CLAUDE_CODE_EFFORT_LEVEL=low`. By precedence the environment variable comes first, so it overrides a level picked with `/effort` | `start.sh`, the `export CLAUDE_CODE_EFFORT_LEVEL=low` line | 14 — `/effort` seems to do nothing |

**Why it happens.** The first item in the precedence list is `CLAUDE_CODE_EFFORT_LEVEL`. Then comes a level picked in the session, then the `--effort` flag, then settings, then the model default. The script sets the first item for every launch, so nothing the user types in the session can win.

**Why it is hard to spot.** Like the key in fault 2, the `export` lives inside the script. Checking your own shell shows nothing, because the script only changes its own process and the `claude` it starts. Reading the script finds it. Other causes of the same symptom are an unsupported level that fell back to a lower one, and an organisation default effort level (model-config mentions one). Pressing `s` in the slider does not stop the level taking effect now: it applies to this session only, so the level would simply not persist into a new session. None of these is the fault here.

**The fix.** Delete the `export` line and its comment. The kit should not pin a level for everyone. A bug in code you did not write suits `high`, and fast back-and-forth suits `low`, so each person chooses. `B.5`'s fixed `start.sh` already has no such line, so it is the fixed file for this fault too.

**Proof.** In a fresh terminal, `grep -n EFFORT start.sh` prints nothing. After `bash start.sh`, `/effort high` changes the level the screen reports.
