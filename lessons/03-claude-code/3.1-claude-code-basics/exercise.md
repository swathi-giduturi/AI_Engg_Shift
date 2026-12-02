Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the acceptance test file below and the outputs stated for it.

# 3.1 Solo exercise — you write the check, Claude Code makes it pass

Build this from an empty folder. Do not copy your lab project. Do not open `solution.md` until your work passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes for Parts 1 to 4, and about 45 more for Part 5 (added 2026-11).

**Cost.** Parts 1 and 2 and the checks are free. Part 3 is one Claude Code session with one main request, and perhaps one or two corrections. That is a very small cost, but the content team did not verify any price. You need a paid Claude subscription or pre-paid Console credits.

**How this differs from the lab.** In the lab, Claude wrote the test. Here **you** write the check first, by hand, from a written rule. Claude Code writes only the function. Then you prove the result with a second set of tests that Claude never saw.

---

## Goal

A small text utility module, `textkit.py`, with two functions:

- `word_count(text)` — you write this by hand.
- `truncate(text, limit)` — Claude Code writes this, against failing tests that you wrote by hand.

You finish with a written session report that names every built-in tool the session used.

All data is synthetic. No real system is touched.

---

## The rules for the two functions

**`word_count(text)`** returns the number of words in `text`. Words are separated by whitespace. Extra spaces do not count as words. Empty text has 0 words.

**`truncate(text, limit)`** shortens text for display.

1. If `limit` is less than 3, raise `ValueError`. This is checked first, whatever the text is.
2. Otherwise, if `text` has `limit` characters or fewer, return it unchanged.
3. Otherwise, return the first `limit - 3` characters of `text`, followed by three dots (`...`). The result is exactly `limit` characters long.

Example: `truncate("hello world", 8)` returns `"hello..."`.

---

## Requirements

### Part 1 — the project, by hand (free)

R1. A new folder **outside this learning workspace** (for example `~/cc-lab/textkit`), with a virtual environment, pytest installed, and a `requirements.txt` (topic 1.1).

R2. `textkit.py` with `word_count(text)`, written by you.

R3. `test_textkit.py` with at least 3 tests for `word_count`, written by you. `python -m pytest` reports them all as passed.

R4. `CLAUDE.md`, written by you, not generated with `/init`. It holds commands only: install, run all tests, run one test file. It is under 10 lines.

### Part 2 — the check, by hand (free)

R5. `test_truncate.py` with at least 5 tests for `truncate`, written by you from the three rules above. Between them they must cover: a text shorter than the limit, a text exactly at the limit, a text longer than the limit (asserting the exact result string), the length of a truncated result, and a limit below 3.

To test that a call raises `ValueError`, basic Python is enough:

```python
def test_limit_below_three_is_rejected():
    try:
        truncate("hello", 2)
    except ValueError:
        return
    assert False, "expected ValueError"
```

R6. Before `truncate` exists, make two separate runs and save what you see:

- `python -m pytest test_textkit.py` must pass (your `word_count` tests).
- `python -m pytest test_truncate.py` must fail with an `ImportError` that names `truncate`, because it cannot be imported yet. This is a collection error: pytest fails while loading the file, before any test runs.

Do not rely on a plain `python -m pytest` for this step. A collection error in one file makes pytest stop with "Interrupted: 1 error during collection" and run no tests at all, so you would see no passing tests. (`resources.md` fact 29; the "Interrupted" wording itself is the content team's expectation, not shown on a pytest docs page. Adding `--continue-on-collection-errors` is the other way to get both files reported.) Copy the last lines of both outputs into your report under "Before". A check that has never failed has not been shown to check anything.

R7. Keep a copy of your test file outside the project:

```bash
cp test_truncate.py ../test_truncate.before.py
```

R8. `request.txt`: the one prompt you will give Claude Code, written before you start the session. It must:

- name the file and the function,
- state the three rules,
- say that the tests already exist and in which file,
- say that no test file may be changed,
- tell Claude to run the tests and keep going until they pass,
- ask for the command it ran and its output.

### Part 3 — the session (small cost)

R9. Activate the environment, then start `claude` in the project folder. Use Manual mode, or Accept edits if you cannot find Manual. Write the mode in your report.

R10. Paste the text of `request.txt` as your request. Read every permission prompt before you approve it. If Claude wants to run a command you do not understand, or to change a test file, refuse.

R11. While it works, record every tool call: the exact tool name, what it acted on, and whether it asked permission.

R12. If you need a correction, type it as a specific follow-up and record it as a correction round. Do not edit `textkit.py` yourself to "help".

### Part 4 — the report (free)

R13. `session-report.md` in the folder **above** the project (so it is not part of the project), with these sections:

| Section | What goes in it |
|---|---|
| Setup | Output of `claude --version`. Which account the login screen reported. Permission mode used. Whether `ANTHROPIC_API_KEY` was set in your shell (yes or no only, never the value). |
| Before | The pytest output from R6. |
| Request | The exact text you sent. |
| Tool log | A table: order, tool name, what it acted on (file or command), asked permission (yes or no). |
| Phases | Each tool call from the log placed under Gather context, Take action or Verify results. |
| Evidence from Claude | The command Claude ran and the output it showed you, copied from the transcript. |
| My own check | The output of the four checks below, run by you. |
| Correction rounds | How many, and what each one said. "None" is a valid answer. |
| What I would change | Two or three lines on your request or your tests. |

---

## Constraints

- Only the Python standard library and pytest.
- Claude Code writes `truncate`. You write everything else.
- No test file is changed during the session, by Claude or by you.
- No real secret in any file. If you record anything about `ANTHROPIC_API_KEY`, record only whether it was set.
- One task per session. Do not ask for anything else in this session.
- Do not use Auto mode for this exercise. You need to see each tool call.
- Nothing in this exercise needs the web, a database or any remote system. If Claude asks to use `WebFetch` or `WebSearch`, or to install anything, refuse and say why in your report.

---

## How to check it works

Run all four checks yourself, in your own terminal, with the environment active. Do not ask Claude to run them.

### Check 1 — your tests pass

```bash
python -m pytest
```

**Pass mark:** every test in `test_textkit.py` and `test_truncate.py` is reported as passed. The count is 3 plus 5 or more, depending on how many you wrote.

### Check 2 — the test file was not changed

```bash
python -c "print(open('test_truncate.py').read() == open('../test_truncate.before.py').read())"
```

**Pass mark:** `True`. If it prints `False`, the check was changed during the session. Find out what changed before you trust any result. Your request told Claude not to change it, but an instruction in a prompt is not enforced. You enforce it by looking.

### Check 3 — acceptance tests that Claude never saw

Only **after** the session has ended, copy this into the project folder as `test_acceptance.py`. It is test scaffolding, not part of your answer.

```python
"""Acceptance tests for textkit. Copy in only after the Claude Code session has ended."""
from textkit import truncate, word_count


def test_word_count_ignores_extra_spaces():
    assert word_count("  one two   three ") == 3


def test_word_count_of_empty_text_is_zero():
    assert word_count("") == 0


def test_short_text_is_unchanged():
    assert truncate("hello", 10) == "hello"


def test_text_exactly_at_the_limit_is_unchanged():
    assert truncate("hello", 5) == "hello"


def test_long_text_is_cut_and_marked():
    assert truncate("hello world", 8) == "hello..."


def test_truncated_result_is_exactly_limit_long():
    assert len(truncate("a" * 50, 10)) == 10


def test_limit_of_three_gives_only_dots():
    assert truncate("abcdef", 3) == "..."


def test_empty_text_is_unchanged():
    assert truncate("", 5) == ""


def test_limit_below_three_is_rejected_for_long_text():
    try:
        truncate("hello", 2)
    except ValueError:
        return
    assert False, "expected ValueError"


def test_limit_below_three_is_rejected_for_short_text():
    try:
        truncate("hi", 2)
    except ValueError:
        return
    assert False, "expected ValueError"
```

Run it:

```bash
python -m pytest test_acceptance.py
```

**Pass mark:** `10 passed`.

**If some fail:** do not fix `textkit.py` by hand. A failure here means your own tests in `test_truncate.py` let something through. Add the missing test to `test_truncate.py`, watch it fail, then go back with `claude -c` and a specific follow-up that names the failing rule. Record it as a correction round. Then run checks 1 to 3 again. (You are changing the test file on purpose now, so make a new copy for check 2.)

### Check 4 — the report can be read by someone who was not there

Read `session-report.md` and answer these from the report alone:

1. Which tool made the change to `textkit.py`, and did it ask permission?
2. Which tool ran the tests, and what was the exact command?
3. Was there a search step? If so, which tool name did it show, and is that what you would expect on your operating system?
4. What is the evidence that the tests passed: a sentence from Claude, or a command with its output?

**Pass mark:** all four can be answered from the report without opening the terminal.

---

## Part 5 — explore, plan, code, commit (added 2026-11)

Do this part only after checks 1 to 4 pass. It adds a second small feature to the same `textkit` project, and this time the whole routine is the point: explore, plan, code, commit. The routine's order is the content team's composition, not an official docs procedure.

**Cost.** One more short Claude Code session, with a plan round. The content team did not verify any price. Do not use `max`. `medium` is enough for this task; higher levels use more tokens.

**The feature.** A new file `report.py` with one function, `summarize(text, limit=20)`. It returns a string made of the word count of `text`, then the text `" words: "`, then the truncated text. It must reuse `word_count` and `truncate` from `textkit.py`, not copy them. Examples:

- `summarize("one two three", 20)` returns `"3 words: one two three"`.
- `summarize("", 10)` returns `"0 words: "`.
- A `limit` below 3 raises `ValueError`, as `truncate` does.

**Different from Part 3:** Claude Code writes `report.py` and nothing else. You write `test_report.py` by hand first. No existing file may change.

### Requirements

R14. **Clean start.** If you use Git: add a `.gitignore` that excludes `.venv/`, `__pycache__/` and `.pytest_cache/`, then make a baseline commit of the finished Parts 1 to 4, and confirm `git status --short` prints nothing. If you do not use Git: copy the project folder to a `.before` sibling folder and say so in the report.

R15. **Your check first.** Write `test_report.py` by hand, with at least 4 tests, covering: a short text, a text that needs cutting (exact string), empty text, and a limit below 3. Run `python -m pytest test_report.py` and save the failing output (the import error for `report`). Copy the file to `../test_report.before.py`.

R16. **Explore.** Start `claude` with the environment active, in Manual mode. Ask at least two read-only questions about the project before you plan anything. Optionally, ask one of them to be answered by a subagent. This is optional because a subagent costs extra tokens, and the best-practices page no longer recommends subagents mainly to protect your context window. Its stated uses are parallel work, keeping noisy output out of your way, and independent review. If you try it, say in your report which of these you wanted. Log every tool call. No file may change in this step.

R17. **Effort.** Before the plan, check whether `CLAUDE_CODE_EFFORT_LEVEL` is set in your shell (record yes or no only). Pick one effort level for this task and write one sentence of reasoning from the lesson's table. Set it with `/effort <level>`. Do not choose `max`. Check `/model` to see whether your model supports the level, and record what you saw. At the end, run `/effort auto`.

R18. **Plan.** Enter plan mode. Give a request that you wrote beforehand in `request2.txt`. It must state the rules above, name `test_report.py` as the existing check, say that no existing file may change, ask for the plan to list the files it will touch and the commands it will run, and ask for the command and its output after the change. Save the text of the plan. While the plan is open, show from your second terminal that `report.py` does not exist yet. Reject the plan once with "No, keep planning" and a specific correction. Then approve it with "Yes, manually approve edits".

R19. **Code.** Read each permission prompt. Refuse any `Edit` or `Write` that targets an existing file. Record every tool call with its name, target and whether it asked permission.

R20. **Commit.** Read the whole diff yourself. If you use Git, run `git add -A`, then `git diff --staged`, then commit with a message you write. Do not ask Claude to commit. Then run `/clear`. If you do not use Git, use `diff -r` against the `.before` folder and write "no Git" in the report.

R21. **Report.** Append a section "Part 5" to `session-report.md` with: Effort (level, reason, env var yes or no, model and what `/model` showed); Plan (the saved text, the correction you gave, what changed in the revised plan); Tool log, with a row that marks the moment you approved the plan; Diff review (one line on what the diff held); Commit (the output of `git log --oneline`, or "no Git"); What I would change.

### Constraints for Part 5

- The Part 3 constraints still apply: standard library and pytest only, no real secret in any file, no `WebFetch`, `WebSearch` or installs, and no Auto mode.
- Claude Code writes `report.py`. You write `test_report.py` and `request2.txt`. Do not edit `report.py` by hand.
- `max` effort is not allowed. The `effortLevel` settings key does not accept it, and it is for hard unattended problems.
- Do not press `Shift+Tab` at the approval prompt unless you mean to approve. If you want to leave, press `Esc` first.

### How to check Part 5

Run these yourself, with the environment active.

**Check 5 — acceptance tests Claude never saw.** After the session, copy this into the project folder as `test_acceptance_report.py`:

```python
"""Acceptance tests for report.summarize. Copy in only after the session has ended."""
from report import summarize


def test_short_text_is_not_cut():
    assert summarize("one two three", 20) == "3 words: one two three"


def test_long_text_is_cut_to_the_limit():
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

```bash
python -m pytest test_acceptance_report.py
```

**Pass mark:** `4 passed`. Also run `python -m pytest` and check that every test in the project passes.

**Check 6 — nothing existing was changed.** Run the comparison from Check 2 for `test_truncate.py` and for `test_report.py` (against `../test_report.before.py`). Both must print `True`. Then run `git diff --staged --stat` before your commit (or `diff -r`) and confirm `textkit.py` is not listed.

**Check 7 — the plan came before the edit.** From your report alone, show that no `Edit` or `Write` row appears before the plan-approval row in the tool log, and that your second-terminal check showed no `report.py` while the plan was open.

**Check 8 — the commit.** With Git: `git log --oneline` shows two commits, the baseline and yours, and `git show --stat HEAD` lists `report.py` and `test_report.py` and no `.venv` files. Without Git: your report has the `diff -r` output.

**Check 9 — effort is explained.** From your report alone, answer: which level did you use and why; what would have overridden your `/effort` setting; and why `max` was not used.

---

## Then grade yourself

Open `rubric.md` and grade your work. After that, read `solution.md` and compare.

Keep the `textkit` folder and your report.
