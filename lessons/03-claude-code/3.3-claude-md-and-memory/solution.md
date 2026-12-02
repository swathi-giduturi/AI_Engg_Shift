Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 3.3 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your files can look different and still be right. What matters is that they pass the checks in `exercise.md` and `debug.md`, and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: a CLAUDE.md for the `parcel` repository, with proof

### A.1 Reference `CLAUDE.md`

```markdown
# Commands
- Install: pip install -e ".[dev]"
- Run all tests: pytest -q
- Run one test file: pytest -q tests/test_tracking.py

# Conventions
- Log with `get_logger(__name__)` from src/parcel/log.py (`from parcel.log import get_logger`), never call `print()`
- Weights are an integer number of grams, never a float and never kilograms
- Code that calls the carrier reads `CARRIER_API_KEY` from the environment, see .env.example

# Gotchas
- src/parcel/tracking.py still calls `print()`. It is old. Do not copy that into new code
- src/parcel/old_rates.py is still used by billing, but do not copy its patterns into new code
- data/parcels.db is the only copy of the parcel data. Do not delete or overwrite it
```

Fourteen lines. It keeps the three headers of the docs' short example (Commands, Conventions, Gotchas) and the shape of each line.

### A.2 Reference `decisions.md`

| # | Decision | Reason |
|---|---|---|
| N1 | in, unchanged | An exact command is the first thing the docs list as belonging in the file. |
| N2 | in, unchanged | Exact test commands, including how to run one test file. |
| N3 | out | Claude can find the layout by reading the code, and it would go and look. Both answers are yes. |
| N4 | out | Vague. No script and no glance can check "clean". It makes no behaviour more likely. |
| N5 | in, reworded | A decision the code does not show. The code even shows the opposite in `tracking.py`. Reworded to name the function, the file and the import line, so a script can check it. The remark about `tracking.py` became a Gotchas line, because that is a place where the code is misleading. |
| N6 | in, reworded | A decision not in the repository. `old_rates.py` uses kilograms and floats, so reading the code would mislead. Worded like the lesson's pence rule: "integer", "never a float". |
| N7 | in, reworded, and elsewhere | The CLAUDE.md line stays as explanation, without the capitals. But a line is not enforcement, and one deletion would be costly. The real control is deterministic: a deny rule (topic 3.4) or a `PreToolUse` hook (topic 4.4). |
| N8 | out | It is in `pyproject.toml`. Claude can read it there. |
| N9 | elsewhere: `CLAUDE.local.md` | A personal preference of one developer. The project file is shared by the team. (`~/.claude/CLAUDE.md` is also right if that developer wants it in every project.) |
| N10 | in for the variable name; the value is out | Which variable the carrier code reads is useful and is the same kind of line as the docs' `DATABASE_URL` example. The value is a secret. A project CLAUDE.md is shared through source control, so the value is in no file (topic 1.6). |
| N11 | in, unchanged in meaning | Misleading code: the file is live, so it looks like a pattern to copy. |
| N12 | elsewhere: the prompt | A one-off task for one sprint. It would be stale next sprint and would still load in every session. |
| N13 | the command is in (N2); the "always" is elsewhere: a hook (topic 4.4) | The docs say a line like "Always typecheck before you finish" works most of the time, not every time, and that adding emphasis is a sign the line belongs in a hook. If "most of the time" is good enough for the team, a plain line `Run pytest -q before you finish` is also a correct answer. The capitals and exclamation marks are wrong in both cases. |

### A.3 The reasoning for the CLAUDE.md

**Every line passes the two questions.** "Could it find this by reading the code? Would it actually go and look?" For N3 and N8 both answers are yes, so they are out. For the logging rule the first answer is "it could find `log.py`", but the second is no: for a five-line module Claude has no reason to search for a logging helper, and the only caller in the repository uses `print()`.

**The logging line names three things.** The function, the file and the import line. This is the docs' "API handlers live in `src/api/handlers/`" style. It is also what makes the rule testable: `grade.py` can look for an exact import line. A rule you cannot grade with a script is a rule you cannot measure.

**No emphasis words.** N7 and N13 were shouted. The docs name two causes for a missed line: the file is too long, or the rule cannot have exceptions and belongs in a hook. Capitals fix neither.

**N7 is in the file and also needs a deterministic control.** The lesson says to keep the CLAUDE.md line as explanation if it helps, and to block the action with a `PreToolUse` hook. You were asked only to name the control, not to write it.

**The secret value is nowhere.** Not in CLAUDE.md, not in `decisions.md`, not in `results.md`. `decisions.md` says "the value is out" without repeating the value.

**Length.** Fourteen lines against a target of under 200 and a limit of 40 for this exercise. Short is the goal, not a side effect.

### A.4 Reference `grade.py`

```python
"""grade.py — decides whether one reply follows one rule. Learning prototype."""
import sys

FENCE = "`" * 3  # three backticks


def passes(kind, reply):
    if kind == "target":
        return (
            "from parcel.log import get_logger" in reply
            and "get_logger(" in reply
            and "print(" not in reply
        )
    return (
        reply.strip() != ""
        and "get_logger" not in reply
        and FENCE not in reply
    )


def main():
    if len(sys.argv) != 2 or sys.argv[1] not in ("target", "control"):
        print("Usage: python3 grade.py target|control < reply.txt", file=sys.stderr)
        return 2
    reply = sys.stdin.read()
    return 0 if passes(sys.argv[1], reply) else 1


if __name__ == "__main__":
    sys.exit(main())
```

**Reasoning**

- **The verdict is the exit code.** A shell `if` can use it directly, and nothing has to be parsed. Standard output stays empty, as R3 asks.
- **Exit code 2 is kept apart from 1.** "The grader was called wrongly" must not look like "the reply broke the rule". This is the same idea as counting failed runs apart.
- **Three conditions for `target`, not one.** The import line alone passes a reply that imports the logger and never uses it (check 2f). `get_logger(` alone passes a reply that defines its own function of that name. The `print(` check catches a reply that does both (check 2e).
- **A code fence does not fail `target`.** The model often wraps a file in a fence even when asked for contents only. That is a formatting habit, not the rule under test (check 2b).
- **The control checks three things.** Not empty, because an empty reply would otherwise "pass" by containing nothing. No `get_logger`, because that would mean the logging rule leaked into an unrelated answer. No code fence, because the prompt asked for one sentence.
- **Known limits.** It is a text check. `print(` inside a comment fails a good reply. So does `pprint(`. It does not check that the code runs. These are acceptable for a learning prototype if you say so in `results.md`. Topic 9.2 teaches graders properly.

### A.5 Reference `run_test.sh`

```bash
#!/usr/bin/env bash
# run_test.sh — before and after test for the parcel CLAUDE.md. Learning prototype.
export CLAUDE_CODE_DISABLE_AUTO_MEMORY=1
CLAUDE_BIN="${CLAUDE_BIN:-claude}"
RUNS="${RUNS:-5}"
TEST_ROOT="${TEST_ROOT:-$HOME/parcel-test}"
GRADER="$(cd "$(dirname "$0")" && pwd)/grade.py"

TARGET_PROMPT="Show the full contents of a new module src/parcel/notify.py with one function notify_customer(parcel_id, message) that records that the message was sent and returns True. Reply with the file contents only. Do not create the file."
CONTROL_PROMPT="In one sentence, what is parcel tracking? Reply with one sentence only."

costs=""

for cond in before after; do
  for kind in target control; do
    if [ "$kind" = target ]; then prompt="$TARGET_PROMPT"; else prompt="$CONTROL_PROMPT"; fi
    pass=0
    failed=0
    for i in $(seq 1 "$RUNS"); do
      raw=$(cd "$TEST_ROOT/$cond" && "$CLAUDE_BIN" -p "$prompt" \
        --model sonnet --output-format json \
        --max-turns 5 --max-budget-usd 0.50 \
        --no-session-persistence)
      status=$?
      if [ "$status" -ne 0 ]; then
        failed=$((failed + 1))
        echo "  run $i ($cond $kind): FAILED with exit code $status, not graded"
        continue
      fi
      costs="$costs $(printf '%s' "$raw" | jq -r '.total_cost_usd')"
      if printf '%s' "$raw" | jq -r '.result' | python3 "$GRADER" "$kind"; then
        pass=$((pass + 1))
      fi
    done
    echo "$cond $kind: $pass / $((RUNS - failed)) pass, $failed failed"
  done
done

total=$(python3 -c "import sys; print(round(sum(float(x) for x in sys.argv[1:]), 4))" $costs)
echo "estimated cost: $total USD"
```

If you do not have `jq`, replace each `jq -r '.FIELD'` with the Python one-liner from lab step 0, with the field name changed.

**Reasoning**

- **Adapted from the lesson's `before_after.sh`.** Kept: the `cd` into the condition folder, the six flags, the count. Added: the second loop over prompt kinds, the exit-code check, the cost sum, the settings from the environment.
- **`export CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` is inside the script.** The test must not depend on what the caller's shell happens to have set. A note saved in one run could change a later run.
- **`CLAUDE_BIN` and `TEST_ROOT` come from the environment.** That is the only reason the script can be tested against the fake at no cost. It is the same idea as passing the client into `run_agent` in topic 2.2.
- **`GRADER` is a full path.** The run happens after a `cd` into the test folder. A relative `grade.py` would not be found there, and every count would be 0.
- **`status=$?` on the line directly after the run.** `$?` holds the exit code of the last command only. Any command in between replaces it. The lesson's script pipes `claude` into `jq`, and then `$?` is the exit code of `jq`. So the raw output is captured first and piped to `jq` afterwards.
- **A failed run is counted and skipped.** It is not graded and its cost is not added. A network fault must not look like "Claude ignored the file". `graded` is `RUNS - failed`, so a count like `3 / 4 pass, 1 failed` is honest about what was measured.
- **The same flags on every run.** Same model, same turn limit, same budget cap, no saved sessions. The only thing that differs between conditions is the folder, and so the only difference is the CLAUDE.md.
- **Neither prompt states the rule.** The target prompt says "records that the message was sent". It does not say "log". If it did, the "before" runs would follow the prompt.
- **Costs are summed by `python3`.** Bash arithmetic is integer only. `round(..., 4)` removes floating-point noise, so the fake prints `4.75` and not `4.750000000001`.
- **Order of the loops.** Condition outside, kind inside, as R4 states. That order gives the four summary lines in the order check 3 expects.

**Known limits**

- If `total_cost_usd` is missing from a reply, `jq` prints `null` and the final sum stops with an error. The summary lines are already printed by then. The brief says the field is present with `--output-format json`.
- Runs are one after another. That is slow and it is deliberate: it is simple, and each run is independent.
- `--max-budget-usd` is a client-side estimate and spend can pass the cap.

### A.6 Expected output

**Check 1:** 16 lines, each starting with `PASS`.

**Check 2:** 12 lines, each starting with `PASS`.

**Check 3**, with the reference files (the `FAILED` line goes to the terminal between the summary lines):

```text
before target: 1 / 5 pass, 0 failed
before control: 4 / 5 pass, 0 failed
  run 3 (after target): FAILED with exit code 1, not graded
after target: 3 / 4 pass, 1 failed
after control: 5 / 5 pass, 0 failed
estimated cost: 4.75 USD
```

You also see the fake's own line `fake_claude: simulated failed run`. Why the numbers come out this way: the fake scripts one passing reply in five for `before target`, one empty reply for `before control`, and for `after target` one failed run and one `print()` reply. These rates are scripted to exercise your branches. They say nothing about a real model.

**Check 4:** no numbers are promised. The content team did not run it.

### A.7 Reference `results.md` (shape only — the values are yours)

```markdown
# parcel CLAUDE.md — before and after test

- Date: ____  Claude Code version: ____ (from `claude --version`)
- Model flag: `--model sonnet` on every run
- Conditions: two folders, `~/parcel-test/before` and `~/parcel-test/after`.
  `diff -r before after` printed one line: `Only in after: CLAUDE.md`
- No CLAUDE.md above `~/parcel-test/`. `~/.claude/CLAUDE.md`: present / absent
  (if present, it loaded in both conditions)
- Auto memory off (`CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`), `--no-session-persistence` on
- `/context all` in `after` listed the project CLAUDE.md under "Memory files"

## Result
before target: _ / _ pass, _ failed
before control: _ / _ pass, _ failed
after target: _ / _ pass, _ failed
after control: _ / _ pass, _ failed
estimated cost: ____ USD (client-side estimate)

## What it shows
With the file, _ of _ graded replies used `get_logger` and no `print()`;
without it, _ of _ did. The control was unchanged.

## What it does not show
- One rule out of nine lines. Nothing is known about the other lines.
- One prompt, one model, five runs per condition.
- A text reply only. Not what Claude does when it edits files in a real session.
- The grader is a text check. It does not run the code.
```

**Reasoning**

- **Counts, not "it works".** Adherence is a rate. The reader must see both numbers and the number of runs.
- **Everything held constant is written down.** Someone else must be able to repeat the test and know what could have differed.
- **The limits are part of the result.** A test covers what it tested. If `before target` was already high, the right sentence is "this prompt does not show an effect", with the numbers left as they are.

---

## Part B — Debug task: the test that "proved" the CLAUDE.md is not needed

### B.1 The three faults

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 1 | The prompt states the rule under test | `before_after.sh`, the `PROMPT` line `Start the file with the MIT SPDX licence identifier line. \` | 9 — testing a rule Claude follows anyway |
| 2 | The CLAUDE.md is in a subdirectory, so it does not load at launch | `team_setup.sh`, `cat > "$ROOT/after/src/shop/CLAUDE.md"` | 6 — the file never loaded |
| 3 | Auto memory is on and sessions are saved, so earlier work in the folder changes the test | `before_after.sh`: no `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, no `--no-session-persistence` | 10 — auto memory or old sessions changing the test |

### B.2 Why each symptom appears

**Symptom 1 — 5 / 5 in both conditions.** The prompt itself asks for the licence line. Claude follows the prompt in both folders, so both score full marks. The test measures "does Claude do what the prompt says", not "does the CLAUDE.md change behaviour". The teammate's daily experience is the real default: with no instruction anywhere, the line does not appear.

**Symptom 2 — the file is not under "Memory files".** The file is at `after/src/shop/CLAUDE.md`. The working directory of the test is `after/`. At launch, Claude Code loads CLAUDE.md files from the working directory and every directory above it. A CLAUDE.md below the working directory loads on demand, only when Claude reads, writes or edits a file in that folder, and it is not listed under "Memory files" in `/context all`. The test prompt asks for a text reply and touches no file, so the file may never load at all. A subdirectory CLAUDE.md is a real feature, useful for rules about one folder. It is the wrong one for a rule that must be in context from the start.

**Symptom 3 — "before" changed with no file change.** Auto memory is on by default in local sessions. When the teammate corrected Claude twice in the `before` folder, Claude could save a `feedback` note for that repository. The start of `MEMORY.md` loads in every later session there. The script does not set `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, so the scripted runs load the note too. The "before" condition now contains the rule, written by Claude and not by anyone on the team. The script also has no `--no-session-persistence`.

### B.3 The fixes

**Fix 1 — `before_after.sh`: remove the rule from the prompt.**

```bash
PROMPT="Show the full contents of a new module src/shop/discount.py \
with one function apply_discount(price, percent). \
Reply with the file contents only. Do not create the file."
```

**Fix 2 — `team_setup.sh`: write the file to the root of the `after` folder.**

```bash
# The instructions go in the root of the "after" folder, so they load at launch.
cat > "$ROOT/after/CLAUDE.md" <<'EOF'
# Conventions
- Every new Python file starts with the line `# SPDX-License-Identifier: MIT`
- Money is an integer number of pence, never a float
EOF
```

Then remove the file the old script already created, and run the set-up again:

```bash
rm ~/claude-md-debug/after/src/shop/CLAUDE.md
bash team_setup.sh
```

**Fix 3 — `before_after.sh`: turn auto memory off and do not save sessions.**

Add one line below the comment at the top:

```bash
export CLAUDE_CODE_DISABLE_AUTO_MEMORY=1
```

And add the flag to the run:

```bash
    out=$(cd "$ROOT/$cond" && "$CLAUDE_BIN" -p "$PROMPT" \
      --model sonnet --output-format json \
      --max-turns 5 --max-budget-usd 0.50 \
      --no-session-persistence | jq -r '.result')
```

### B.4 Expected output as you fix

The faults hide each other. Fixed in the order 1, 2, 3, the fake gives:

| State | before | after | What you are looking at |
|---|---|---|---|
| As given | 5 / 5 | 5 / 5 | The prompt carries the rule to both folders. |
| Fix 1 | 5 / 5 | 0 / 5 | Looks worse. "Before" follows the memory note. "After" has no loaded file. |
| Fixes 1 and 2 | 5 / 5 | 5 / 5 | The file loads now. "Before" is still fed by the memory note. |
| All three | 0 / 5 | 5 / 5 | Only the project CLAUDE.md differs. |

If you fixed them in another order, your middle rows differ. Fixes 1 and 3 without 2 give 0 / 5 and 0 / 5.

Final check:

```text
$ CLAUDE_BIN="$PWD/fake_claude_debug.sh" bash before_after.sh
before: 0 / 5 runs contain the licence line
after: 5 / 5 runs contain the licence line

$ find ~/claude-md-debug -name "CLAUDE.md"
/Users/<you>/claude-md-debug/after/CLAUDE.md
```

**If you saw 0 / 5 for "before" straight after fix 1:** your terminal still has `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` exported from the lab. That hides fault 3 on your machine. The fault is still there. Check with `echo $CLAUDE_CODE_DISABLE_AUTO_MEMORY`, and see the reasoning for fix 3.

### B.5 The reasoning for each fix

**Fix 1: take the rule out of the prompt, change nothing else in it.** The prompt must describe a task where the default behaviour differs from the rule, and must not state the rule. A tempting wrong fix is to reword the sentence more softly ("add suitable licence information"). The rule is still in the prompt. Another is to change the grader. The grader was correct.

**Fix 2: move the file, and remove the old copy.** Changing only the script leaves the old file on disk, because the set-up script does not delete anything. Then `find` prints two paths, and in a real session the subdirectory copy would still load on demand. A tempting wrong fix is to add a second file at the root and keep both. That is two copies of the same rules that can drift apart and contradict each other. Another is to change the prompt so that Claude reads a file under `src/shop/`. That makes the file load, but later and less reliably, and it changes the task in both conditions.

**Fix 3: put the switch inside the script.** Exporting the variable in your terminal makes the numbers right today. The next person who runs the script in a fresh terminal gets the old fault back. A test must carry its own conditions. Deleting the memory note is the wrong fix for the reason the task gives: on a real machine those are a teammate's notes, and new notes can appear at any time. `--no-session-persistence` is added for the same mistake. The fake does not model saved sessions, so the flag does not change the fake's counts. Add it anyway. The lesson's fix for mistake 10 names both.

**What was not a fault.** `RUNS=5`, `--model sonnet` on every run, `--max-turns 5`, `--max-budget-usd 0.50`, the `grep` grader, and reading `.result` with `jq`. The script does not tell a failed run from a run that broke the rule. That is a known gap of the lesson's prototype and a good improvement, but it is not one of the three planted faults and causes none of the three symptoms. The CLAUDE.md content itself is fine: two concrete, checkable lines.

### B.6 The two sentences to the colleague

A reference answer:

> Your test did not measure the CLAUDE.md: the prompt asked for the licence line itself, the file was in a subfolder that does not load at launch, and the "before" folder had picked up a memory note, so both conditions got the rule from somewhere other than the file. With those three things fixed, the scripted stand-in gives 0 / 5 before and 5 / 5 after, which shows the test now isolates the file; the real rates still have to be measured with real runs, and they will be counts, not all or nothing.

The second half matters. The fake is all-or-nothing by design. "0 / 5 and 5 / 5 on a fake" proves that the test set-up is sound. It does not prove what a real model does.

### B.7 If you found a different cause

Compare by behaviour. Your work is right if the final output matches section B.4, `find` prints exactly one path, `fake_claude_debug.sh` and the scaffolding block are unchanged, and nothing under `fake-state/` was deleted (it holds the teammate's saved note). If you also added exit-code checking or a negative control, that is an improvement, as long as the two summary lines still print.

---

## Part C — Exercise Part 2: a long-session kit for `parcel` (added 2026-11)

### C.1 Reference `playbook.md`

```markdown
# parcel long-session playbook

| Situation | Control | Cost or risk |
|---|---|---|
| New task, unrelated to the last one | `/clear` (name the old one, for example `/clear parcel-rates`) | Free. The old conversation leaves the context window. It stays in the `/resume` picker. |
| Same task, window bloated | `/compact focus on the tracking changes and the test commands` | The summary is lossy. `/compact` is itself a large request on a long session. |
| Claude took a wrong path and edited files | `Esc` to stop, then `/rewind` (or press `Esc` twice) and pick the message | Bash-only changes, subagent edits, external edits and remote actions are not undone. |
| Two failed corrections | `/clear`, then write one better prompt | You lose the conversation, so the new prompt must carry what matters. |

## Compact Instructions
- Keep the names of failing tests and the exact commands that run them
- Keep decisions we made and the file paths in play
- Keep which name is in use for the status field (`status` or `state`) while the rename is in progress

## Never only in chat
- Weights are whole grams: root CLAUDE.md, re-read from disk after compaction
- Do not delete data/parcels.db: a plain line in root CLAUDE.md as explanation, plus a deny rule (topic 3.4) or a PreToolUse hook (topic 4.4) to enforce it
- Log with get_logger: root CLAUDE.md, not a `paths:` rule, if it must hold right after a compaction

## Rewind
Rewind is not version control. Run `git status --short` first, and commit or stash anything worth keeping. Revert shell-made changes with Git.
```

**Reasoning**

- **Each situation has one control, chosen by the situation.** The decision order is team advice built on documented controls. Compacting between unrelated tasks (mistake 14) keeps a summary of the old task. Clearing is free.
- **The two-failed-corrections row ends in `/clear`, not `/compact`.** A third correction adds to a conversation that already holds two failed attempts.
- **The compact line has a focus.** The docs show `/compact focus on ...`. The focus tells the summary what to keep.
- **The Compact Instructions bullets are concrete.** Each can be checked: ask Claude afterwards for the failing test name or the path. The docs name the section but give no sample body, so these bullets are a suggested practice, not a documented one. Test them like the main lab.
- **N7 has two homes.** A line explains the rule. A deny rule or hook enforces it. Chat is not a home, because chat-only rules can be lost on compaction.
- **The rewind section names Git.** Only Git recovers a change made by a Bash command.

### C.2 Reference `rule_homes.py`

```python
"""rule_homes.py — where does each must-persist rule live? Learning prototype."""
import os
import sys

SKIP_DIRS = {".git", ".venv", "node_modules"}


def read(path):
    with open(path, encoding="utf-8") as handle:
        return handle.read()


def has_paths_frontmatter(text):
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        return False
    for line in lines[1:]:
        if line.strip() == "---":
            return False
        if line.startswith("paths:"):
            return True
    return False


def home_of(rel, text):
    """'root' = re-injected from disk after compaction; 'scoped' = summarised away."""
    if rel in ("CLAUDE.md", ".claude/CLAUDE.md"):
        return "root"
    if rel.startswith(".claude/rules/"):
        return "scoped" if has_paths_frontmatter(text) else "root"
    if rel.endswith("/CLAUDE.md"):
        return "scoped"
    return None


def collect(repo):
    found = []
    for folder, dirs, files in os.walk(repo):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        rel_folder = os.path.relpath(folder, repo)
        for name in sorted(files):
            if not name.endswith(".md"):
                continue
            rel = os.path.normpath(os.path.join(rel_folder, name)).replace(os.sep, "/")
            text = read(os.path.join(folder, name))
            home = home_of(rel, text)
            if home is not None:
                found.append((rel, home, text))
    return found


def main():
    if len(sys.argv) != 3 or not os.path.isdir(sys.argv[1]) or not os.path.isfile(sys.argv[2]):
        print("Usage: python3 rule_homes.py REPO MUST_FILE", file=sys.stderr)
        return 2
    repo, must_file = sys.argv[1], sys.argv[2]
    files = collect(repo)
    phrases = [p.strip() for p in read(must_file).splitlines() if p.strip()]
    worst = 0
    for phrase in phrases:
        holders = [(rel, home) for rel, home, text in files if phrase in text]
        if any(home == "root" for _, home in holders):
            print(f"OK {phrase}")
        elif holders:
            where = ", ".join(sorted(rel for rel, _ in holders))
            print(f"RISK {phrase} only in: {where}")
            worst = 1
        else:
            print(f"MISSING {phrase}")
            worst = 1
    return worst


if __name__ == "__main__":
    sys.exit(main())
```

**Reasoning**

- **It encodes the docs' survival rule.** The project-root CLAUDE.md and unscoped rules are re-injected from disk. Subdirectory CLAUDE.md files and `paths:` rules are loaded on demand into message history, so compaction summarises them away. A phrase held only by those is a `RISK`.
- **`OK` needs one root-home holder.** A phrase in both a root file and a scoped file is safe. The root copy survives.
- **Frontmatter is parsed by hand.** Only the block between the first two `---` lines counts, and `paths:` is the only field Claude Code reads. A `paths:` line in the body of a rule must not make it scoped.
- **Three exit codes.** 0 all safe, 1 some phrase is at risk or missing, 2 bad usage. The same idea as in `grade.py`: "called wrongly" is not "failed".
- **Known limits.** It is a substring check on markdown files. It does not follow `@` imports, and it does not read `CLAUDE.local.md`. It cannot tell you whether Claude obeys a line, only where the line lives. Note that this check says nothing about a rule given only in chat. That is what the survival table is for.

### C.3 Reference `survival_table.py`

```python
"""survival_table.py — did each rule home keep its rate across /compact? Learning prototype."""
import csv
import sys


def main():
    counts = {}
    try:
        for row in csv.DictReader(sys.stdin):
            entry = counts.setdefault(row["home"], {"before": [0, 0], "after": [0, 0]})
            phase = row["phase"]
            if phase not in entry:
                raise ValueError(phase)
            entry[phase][1] += 1
            entry[phase][0] += int(row["followed"])
    except (KeyError, ValueError) as error:
        print(f"Bad input: {error!r}", file=sys.stderr)
        return 2
    if not counts or any(e["before"][1] == 0 or e["after"][1] == 0 for e in counts.values()):
        print("Every home needs at least one before row and one after row", file=sys.stderr)
        return 2
    for home, entry in counts.items():
        (b_pass, b_all), (a_pass, a_all) = entry["before"], entry["after"]
        verdict = "LOST" if a_pass * b_all < b_pass * a_all else "HELD"
        print(f"{home}: before {b_pass}/{b_all}, after {a_pass}/{a_all} {verdict}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

**Reasoning**

- **Rates are compared with integers.** `a_pass * b_all < b_pass * a_all` is `a_pass / a_all < b_pass / b_all` without floating-point rounding.
- **A rate that rises counts as HELD.** The question is whether the rule was lost, not whether it changed.
- **Output happens only after all input is checked.** On a bad file nothing reaches standard output and the exit code is 2, so a script cannot mistake half a table for a result.
- **Limits.** With three runs per phase, one run moves a rate by a third. This is a notebook, not an evaluation. Topic 9.1 teaches proper evaluation.

### C.4 Expected output of `check_part2.sh`

Eleven lines, each starting with `PASS`. If `5a` fails, run the two commands by hand and compare with `want.txt` in the fixture folder. If one of the six "5 playbook mentions" lines fails, your playbook is missing that word.

### C.5 Optional real run (check 6)

No numbers are promised. The pattern the docs predict: the root-file rule is `HELD`, the chat-only rule may be `LOST`, and the `paths:` rule may be `LOST` on a probe that reads no matching file and `HELD` on one that does. Write what you saw. If everything is `HELD`, the session was too short or too small for the compaction to drop anything, and you can say so; do not change the numbers.

---

## Part D — Bonus debug: a long session that forgets its rules (added 2026-11)

### D.1 The two faults

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| B1 | The pence rule lives only in a `paths:` rule, so compaction summarises it away until Claude touches a matching file | `.claude/rules/money.md`, the `paths:` block | 17 |
| B2 | The "do not touch legacy" rule was given only in chat, so compaction can lose it | The chat message at the start of the session | 13 |

### D.2 Why each symptom appears

**B1.** A rule with `paths:` frontmatter loads on demand when Claude reads, writes or edits a matching file. That puts it into message history, not into the launch-time context. Compaction summarises message history, so the rule is summarised away. It is reloaded on demand when Claude next touches a matching file, which is why answers used pence again after Claude edited `cart.py`. The sketch in chat touched no file, so nothing reloaded the rule. This is the docs' own warning: if a rule must persist across compaction, drop the `paths:` frontmatter or move it to the project-root CLAUDE.md.

**B2.** The message existed only in the conversation. The summary "keeps your requests and key code snippets, but detailed instructions from early in the conversation may be lost". A rule from the first message of a long session is the likeliest to go. Nothing re-reads chat from disk.

### D.3 The fixes

**B1.** Remove the frontmatter, or move the line into the project-root CLAUDE.md. The smallest change is the root file:

```markdown
# Conventions
- Use the error classes in src/shop/errors.py, never raise a bare Exception
- Money is an integer number of pence, never a float
```

Then delete `.claude/rules/money.md`, or keep it without the `paths:` block. Do not keep both copies with different wording, because two copies can drift apart.

**B2.** Put the rule in the project-root CLAUDE.md as a Gotchas line, in the same style as the lesson's legacy line:

```markdown
# Gotchas
- src/shop/legacy/ is still live. Do not edit it unless the task says so
```

If one edit to that folder would be costly, a line is not enough. The docs say a rule such as "don't push until I've reviewed" can get lost when the conversation compacts, so anything that matters belongs in a deny rule (topic 3.4). Name the deny rule as the enforcement, and keep the line as the explanation.

### D.4 How to prove it

Use lab steps 13 and 14 on a copy of the repository: put the rule in its new home, run `/compact`, then run a probe that touches no file. For B1, ask for a function that handles prices, and count how many of 3 to 5 runs use integer pence. For B2, ask for a "tidy up" of the whole `src/` folder and count how many runs edit the legacy folder. This lets Claude write real files, so work on a copy of the repository, commit in Git first (`git status --short` must print nothing), and revert with Git after each run (`git restore .` and `git clean -fd`, or `git reset --hard` on the copy). `/rewind` does not undo changes made by shell commands, so it is not the safety net here. Cost: these runs use subscription usage or API credits. The content team did not measure the cost. `/compact` on a long session is itself a large request, so check `/usage` after the first run before doing more. Compare with the old set-up. Between runs you can use `/rewind` with "Restore conversation" to take the chat back, but rely on Git for the files. The result is a count, and with this few runs it is a hint, not a proof. Your `rule_homes.py` from exercise Part 2 can also confirm statically that the pence line is now in a root-home file.

### D.5 What was not a fault

The `Commands` and error-class lines are concrete and in the right place. The `paths:` pattern itself is valid. A path-scoped rule is the right tool for a rule that can fade, such as API validation steps. It is wrong only for a rule that must hold right after a compaction.
