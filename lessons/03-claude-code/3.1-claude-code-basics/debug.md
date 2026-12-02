Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the kit files below and the outputs stated for them.

# 3.1 Debug task — the notes-project starter kit

A colleague prepared a small kit so that anyone on the team can start Claude Code on the notes project with one command and get a bug fixed. They say it is finished: "run `bash start.sh` and it does the rest."

The kit has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8. The faults are in the kit, not in the Python. A **bonus fourth fault** was added in 2026-11 (see symptom 4); it matches one of the added common mistakes. Fault 4 is optional: the task is complete when the three main faults are fixed.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three (and the bonus if you attempt it), or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** finding and fixing all three faults is free. You do it by reading, and by running the free checks below. The last, optional step runs the fixed kit once for real. That is one short Claude Code session and a very small cost. The content team did not verify any price.

**Safety.** Do **not** run `start.sh` as given. Read it first. Do not put any real key in any file. No step in this task needs one.

All data is synthetic.

---

## The kit

Make a new folder outside this learning workspace, for example `~/cc-lab/notes-kit`. Create a virtual environment in it, activate it, and install pytest (topic 1.1). Then save these four files.

### `notes.py`

```python
"""Notes search tool. Learning prototype. Synthetic data."""

NOTES = [
    {"id": 1, "title": "Standup", "body": "Discuss the release checklist."},
    {"id": 2, "title": "Retro", "body": "The deploy script failed twice."},
    {"id": 3, "title": "Planning", "body": "Release date moved to Friday."},
]


def search_notes(word, notes=NOTES):
    """Return the ids of the notes whose title or body contains the word."""
    found = []
    for note in notes:
        text = (note["title"] + " " + note["body"]).lower()
        if word in text:
            found.append(note["id"])
    return found
```

### `test_notes.py`

```python
from notes import search_notes


def test_finds_a_lower_case_word():
    assert search_notes("deploy") == [2]


def test_unknown_word_finds_nothing():
    assert search_notes("budget") == []
```

### `CLAUDE.md`

```markdown
# Commands
- Activate the environment before any command: source .venv/bin/activate
- Run all tests: python -m pytest
- Run one test file: python -m pytest test_notes.py
```

### `start.sh`

```bash
#!/bin/bash
# start.sh - start a Claude Code session on the notes project and fix the search bug.
# Run it from the project folder:  bash start.sh

# Use the team key so that nobody has to log in.
export ANTHROPIC_API_KEY="$NOTES_TEAM_KEY"

# Keep the cost down on every run.
export CLAUDE_CODE_EFFORT_LEVEL=low

claude "searching the notes for a word typed with a capital letter finds nothing, although the notes contain that word. look at search_notes in notes.py and fix it."
```

`claude "task"` starts an interactive session with a first prompt (lesson section 6).

**The Python bug is not one of the three faults.** `search_notes` has a real bug. Fixing it is the job the kit was built to do. Your three faults are about how the kit sets up and drives Claude Code.

---

## The symptoms

These are written as reports from made-up team members. They describe what was seen, not the cause.

**Symptom 1.** "I opened a new terminal, went to the project folder and ran `bash start.sh`. Claude made its change and then tried to run the tests. The `Bash` call failed: it said there was no module named `pytest`. On another try it ran the activate line from CLAUDE.md first, and the test run straight after it failed in the same way. The tests run fine when I type `python -m pytest` in the terminal I normally work in. Twice, Claude spent several extra calls hunting for a way to run them."

**Symptom 2.** "I have a Claude subscription. The first time I ran the kit, the browser login never appeared. I was asked to approve a key, and I said yes to get on with it. At the end of the month the team's Console account showed usage that nobody had planned for."

**Symptom 3.** "Claude finished with 'Fixed. All tests pass.' I scrolled back through the transcript. On one run there was no test command at all. On another run there was one, and it showed `2 passed`. That is the same two tests that passed before anything was changed. Nobody can show that the bug was ever reproduced, or that it is gone."

**Symptom 4 (bonus, added 2026-11).** "The change touches several files and I wanted Claude to think harder, so I typed `/effort high` inside the session. The command was accepted, but the answers look and feel the same as before. I checked my own shell and the variable I know about is not set there. Switching the model did not help either."

---

## Free checks you can run without Claude Code

Run these in the kit folder with the environment active.

**Check A — the state of the tests and the bug.**

```bash
python -m pytest
python -c "from notes import search_notes; print(search_notes('release'))"
python -c "from notes import search_notes; print(search_notes('Release'))"
```

With the kit as given you should see `2 passed`, then `[1, 3]`, then `[]`. The last line is the bug.

**Check B — what "a separate process" means.** This is a simulation with an ordinary terminal command, `bash -c`, which runs one command in a new process. It is not Claude Code, and the command is not from the brief. Open a new terminal, go to the kit folder, do not activate anything, and run:

```bash
which python3
bash -c "source .venv/bin/activate; which python3"
bash -c "which python3"
```

Write down the three outputs and compare the second with the third.

---

## Your task

1. For each symptom (1 to 3, and optionally bonus symptom 4), write one sentence that names the cause and the line or lines responsible. Do this before you change any file.
2. Fix the faults (the three, and the bonus one if you attempt it). Change as little as you can. Do not fix the bug in `notes.py` by hand.
3. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
4. Prove each fix against this list. For free, you can read your fixed kit and say what each behaviour would be. Step 5 tests them for real.

   | Symptom | A behaviour you can test or read for in your fixed kit |
   |---|---|
   | Symptom 1 | In a fresh terminal with no environment active, running `bash start.sh` ends with a Claude `Bash` call that finds pytest, on the first try. |
   | Symptom 2 | The first-run login screen lets you choose your own account. |
   | Symptom 3 | The request supplies a pass/fail check that fails before the fix, and asks for the proof. |
   | Symptom 4 (added 2026-11) | `grep -n EFFORT start.sh` prints nothing, and after `bash start.sh` a level you pick with `/effort` is the level the screen reports. |

5. **Optional, with a very small cost.** Run your fixed kit once for real. Use Manual or Accept edits mode. Before you approve anything, check which account the session reports. Then confirm, in your own terminal:

   ```bash
   python -m pytest
   python -c "from notes import search_notes; print(search_notes('Release'))"
   ```

   You should see more than 2 tests, all passed, and `[1, 3]`. In the transcript you should find a `Bash` call running the tests that did not fail on a missing module, and a final message with the command and its output.

Then compare your work with `solution.md`.
