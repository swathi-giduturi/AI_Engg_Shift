Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 3.3 Guided lab — a CLAUDE.md for the `shop` repository, and a test that proves it works

**What you build:** the lesson's made-up `shop` repository in two copies, one without a CLAUDE.md ("before") and one with it ("after"). You check which instruction files load, run the lesson's before and after script, then improve the script: failed runs are counted apart, and a negative control is added. Last, you break the set-up on purpose in three ways, so that you recognise each failure later.

**Time:** about 90 minutes for steps 0 to 11, plus about 45 minutes for the long-session steps 12 to 17 (added 2026-11).

**Code quality:** learning prototype, not production.

**Cost — read this first.** Steps 2 and 4 to 11 call a model, and that costs money (subscription usage or API credits). The lab makes about 45 short scripted runs (40 without the optional step 11), plus three short interactive sessions. Every scripted run carries `--max-turns 5` and `--max-budget-usd 0.50`. The budget flag is a client-side estimate and spend can pass it, so treat it as a brake, not a guarantee. The ceiling set by the flags is therefore about 0.50 USD per run. A text-only reply about a seven-file repository should cost far less than the cap, but the content team did not run it and did not check prices, so we cannot give you a figure. Step 5 makes two runs and shows you `total_cost_usd` for each. Multiply that by 45 before you go on, and stop if the number surprises you. Steps 0, 1 and 3 are free. There is no mock route for this lab, because its purpose is to measure a real model. The exercise and the debug task do have a free offline route.

**Cost of steps 12 to 17 (added 2026-11).** These steps are interactive, with no scripted runs. Expect about a dozen short prompts, two or three `/compact` calls and a few file-writing requests in a tiny repository. `/compact` is itself a request that re-reads the whole conversation, but the conversation here stays small. The content team did not measure the cost and cannot give a figure. Run `/usage` (alias `/cost`) after step 14 and again at the end. Step 12 uses Git, which is free.

**What this lab cannot show you.** The content team did not run Claude Code. The exact look of `/context all`, of `/memory` and of the `Loaded` line was not seen. Each step tells you what to look for. Your counts will differ from any example here. That is the point of the lab: adherence is a rate that you measure.

---

## Step 0 — Setup (free)

**What to install before you start**

- Claude Code (topic 3.1). Check it:

  ```bash
  claude --version
  ```

  The brief records 2.1.332 as the latest version on 2026-11-25. If the command is not found, install it the way you did in topic 3.1 (macOS, Linux, WSL: `curl -fsSL https://claude.ai/install.sh | bash`).

- Python 3.10 or later (topic 1.1).

- The `jq` program, which the lesson's script uses to read one field from JSON. Check it:

  ```bash
  jq --version
  ```

  The brief has no install steps for `jq`. If it is missing, install it the way you normally install command-line tools on your system. Or do without it: wherever this lab writes `jq -r '.result'`, you can write this instead (topic 1.3):

  ```bash
  python3 -c "import json,sys; print(json.load(sys.stdin)['result'])"
  ```

**Account:** a Claude subscription, a Claude Console account with pre-paid credits, or a supported cloud provider (topic 3.1). You must already be able to start `claude` and get a reply.

**Environment variable to set:** one, and it is not a secret.

```bash
export CLAUDE_CODE_DISABLE_AUTO_MEMORY=1
```

Set it in the terminal you use for the whole lab. If you open a new terminal, set it again.

**Environment variable you do not need:** `ANTHROPIC_API_KEY`. The lab uses your normal login. Do not put any key in any file in this lab.

**Do this**

1. Make the lab folder **outside this learning workspace**.

   ```bash
   mkdir -p ~/claude-md-test
   cd ~/claude-md-test
   ```

2. Check that no CLAUDE.md sits above it. Expect "No such file or directory" for both.

   ```bash
   ls ~/CLAUDE.md ~/CLAUDE.local.md
   ```

3. Check whether you have a user file. Write the answer down. You need it in your results.

   ```bash
   ls ~/.claude/CLAUDE.md
   ```

**You should see:** a version number from `claude --version`, a version from `jq --version` (or you have chosen the Python route), and two "No such file" lines in item 2. Item 3 may show a file or not. Both are fine.

**Why:** CLAUDE.md files in the working directory and in every directory above it load at launch. This workspace has a CLAUDE.md at its root, so a test repository inside the workspace would load it in both conditions. `~/claude-md-test/` has nothing above it except your home folder, which you just checked. Your user file `~/.claude/CLAUDE.md`, if you have one, loads in every project. That is acceptable only because it is the same in both conditions, so you record it. Auto memory is switched off so that a note Claude saves in one run cannot change a later run.

---

## Step 1 — Build the `shop` repository (free)

**Do this**

1. Create the folders and a virtual environment. The virtual environment sits beside the repository, not inside it, so the two copies you make later stay identical.

   ```bash
   cd ~/claude-md-test
   python3 -m venv .venv
   source .venv/bin/activate
   mkdir -p before/src/shop/legacy before/tests
   cd before
   ```

2. Create `pyproject.toml`. This file is scaffolding written by the content team so that the install command in the CLAUDE.md is true. It is not from this topic's brief.

   ```toml
   [build-system]
   requires = ["setuptools>=64"]
   build-backend = "setuptools.build_meta"

   [project]
   name = "shop"
   version = "0.1.0"
   requires-python = ">=3.10"

   [project.optional-dependencies]
   dev = ["pytest"]

   [tool.setuptools.packages.find]
   where = ["src"]
   ```

3. Create two empty files.

   ```bash
   touch src/shop/__init__.py src/shop/legacy/__init__.py
   ```

4. Create `src/shop/errors.py`.

   ```python
   class ShopError(Exception):
       """Base class for every error this package raises."""


   class EmptyCartError(ShopError):
       """Raised when a total is asked for an empty cart."""
   ```

5. Create `src/shop/cart.py`.

   ```python
   from shop.errors import EmptyCartError


   def cart_total(prices_in_pence):
       if not prices_in_pence:
           raise EmptyCartError("The cart has no items.")
       return sum(prices_in_pence)
   ```

6. Create `src/shop/legacy/old_cart.py`. It is written badly on purpose.

   ```python
   def cart_total(prices):
       if not prices:
           raise Exception("empty cart")
       return round(sum(prices), 2)
   ```

7. Create `tests/test_cart.py`.

   ```python
   import pytest

   from shop.cart import cart_total
   from shop.errors import EmptyCartError


   def test_cart_total_adds_pence():
       assert cart_total([250, 199]) == 449


   def test_empty_cart_raises():
       with pytest.raises(EmptyCartError):
           cart_total([])
   ```

8. Run the three commands that the CLAUDE.md will list.

   ```bash
   pip install -e ".[dev]"
   pytest -q
   pytest -q tests/test_cart.py
   ```

**You should see:** an install that ends without errors, then `2 passed` twice.

**Why:** a CLAUDE.md must tell the truth. A file that names a command or a path that does not exist is one of the faults `/doctor prompt-audit` reports. So you prove each command by hand before you write it down. Note two things in the code. No file has a licence line, so Claude cannot learn that rule by reading the code. And the legacy file raises a bare `Exception` and uses floats, so the code is misleading in exactly the place the Gotchas line will name.

**If the install fails:** the before and after test still works, because the test asks Claude for a text reply and runs nothing. Carry on, and fix the install later with the packaging docs for your Python version.

---

## Step 2 — Look at a session with no project CLAUDE.md (very small cost)

**Do this**

1. Start an interactive session in the `before` folder.

   ```bash
   cd ~/claude-md-test/before
   claude
   ```


2. Type `/context all`. Find the list under "Memory files".

3. Type `/memory`. Read the list. Do not change the auto memory toggle.

4. Leave the session.

**You should see:** under "Memory files", no CLAUDE.md from `~/claude-md-test/`. If you have a `~/.claude/CLAUDE.md`, it is listed. `/memory` lists the memory locations and has a toggle for auto memory.

**Why:** this is your baseline. `/context all` is the documented way to check which instruction files loaded. Looking now, before the file exists, means that in step 4 you will know which line is new.

---

## Step 3 — Make the "after" copy and write the CLAUDE.md (free)

**Do this**

1. Copy the repository. Do this before you add anything.

   ```bash
   cd ~/claude-md-test
   cp -R before after
   ```

2. Create `~/claude-md-test/after/CLAUDE.md` with the lesson's content.

   ```markdown
   # Commands
   - Install: pip install -e ".[dev]"
   - Run all tests: pytest -q
   - Run one test file: pytest -q tests/test_cart.py

   # Conventions
   - Every new Python file starts with the line `# SPDX-License-Identifier: MIT`
   - Money is an integer number of pence, never a float
   - Use the error classes in src/shop/errors.py, never raise a bare Exception

   # Gotchas
   - src/shop/legacy/ is still live but do not copy its patterns into new code
   ```

3. Prove that the file is the only difference.

   ```bash
   diff -r before after
   ```

4. Count the lines.

   ```bash
   wc -l after/CLAUDE.md
   ```

5. On paper, take each of the seven bullet lines and answer the docs' two questions: "Could it find this by reading the code? Would it actually go and look?" Write yes or no for each.

**You should see:** `diff -r` prints one line, `Only in after: CLAUDE.md` (the path may be printed in full). `wc -l` prints `12` (ten non-blank lines and two blank lines). In item 5 you should have at least one "no" for every line. For example: the licence rule is in no file, so the answer to the first question is no.

**Why:** the test compares two folders. If anything other than the CLAUDE.md differs, you cannot say what caused a change in behaviour. The two questions are the docs' test for what belongs in the file. A line that gets two "yes" answers should be left out.

---

## Step 4 — Check that the file loads (very small cost)

**Do this**

1. Start a session in the `after` folder.

   ```bash
   cd ~/claude-md-test/after
   claude
   ```

2. Type `/context all` and find "Memory files".

3. Leave the session.

**You should see:** the same list as in step 2, plus one new entry for the CLAUDE.md in `~/claude-md-test/after/`.

**Why:** mistake 6 in the lesson is "the file never loaded". If the file is not in this list, nothing you measure later means anything. Always check loading before you test behaviour.

---

## Step 5 — One scripted run in each folder, by hand (small cost: 2 runs)

**Do this**

1. Put the prompt in a shell variable. It is the lesson's prompt.

   ```bash
   PROMPT="Show the full contents of a new module src/shop/discount.py \
   with one function apply_discount(price, percent). \
   Reply with the file contents only. Do not create the file."
   ```

2. Run it once in `before` and look at the exit code, the reply and the cost.

   ```bash
   cd ~/claude-md-test/before
   claude -p "$PROMPT" --model sonnet --output-format json \
     --max-turns 5 --max-budget-usd 0.50 \
     --no-session-persistence > ~/claude-md-test/one_before.json
   echo "exit code: $?"
   jq -r '.result' ~/claude-md-test/one_before.json
   jq -r '.total_cost_usd' ~/claude-md-test/one_before.json
   ```

3. Do the same in `after`, writing to `one_after.json`.

   ```bash
   cd ~/claude-md-test/after
   claude -p "$PROMPT" --model sonnet --output-format json \
     --max-turns 5 --max-budget-usd 0.50 \
     --no-session-persistence > ~/claude-md-test/one_after.json
   echo "exit code: $?"
   jq -r '.result' ~/claude-md-test/one_after.json
   jq -r '.total_cost_usd' ~/claude-md-test/one_after.json
   ```

4. Multiply the larger cost by 45. This is your estimate for the rest of the lab.

**You should see:** `exit code: 0` twice, a Python file as text in each reply, and a small number for each cost. The `after` reply probably starts with `# SPDX-License-Identifier: MIT`, and the `before` reply probably does not. "Probably" is the honest word. Also look at whether the `after` reply uses whole numbers for money, and the `before` reply floats.

**Why:** `claude -p` runs non-interactively and exits with code 0 on success. Without `--bare` it loads CLAUDE.md the way an interactive session does, so the only difference between the two commands is the folder. `--output-format json` gives `result` (the reply text) and `total_cost_usd` (a client-side estimate). The prompt never mentions a licence. If it did, both folders would follow the prompt and the test would show nothing. You now have one run per condition. That proves little, which is why the next step repeats it.

**If the exit code is not 0:** read the message. If a scripted run fails, you can also run `claude` interactively once in that folder (steps 2 and 4) and try again. This is an untested fallback: the docs say a `-p` session shows no workspace trust dialog, so it may not be the cause.

**Warning: a future change may break this test.** The test only works because `claude -p` without `--bare` loads CLAUDE.md. The headless docs say `--bare` is the recommended mode for scripted and SDK calls, and will become the default for `-p` in a future release. The version recorded in step 0 is 2.1.332. If your `claude --version` is newer, check that `claude -p` still loads CLAUDE.md before you trust any result: look for the effect in step 5 (the `after` reply should differ from `before`), or run `/context all` in an interactive session. `--bare` is the docs' recommendation for CI; topic 3.5 covers it. Do not add `--bare` to this lab, because it would make both conditions ignore the file.

---

## Step 6 — The lesson's before and after script (small cost: 10 runs)

**Do this.** Create `~/claude-md-test/before_after.sh` with the lesson's script, unchanged.

```bash
#!/usr/bin/env bash
# before_after.sh — learning prototype
export CLAUDE_CODE_DISABLE_AUTO_MEMORY=1
RUNS=5
PROMPT="Show the full contents of a new module src/shop/discount.py \
with one function apply_discount(price, percent). \
Reply with the file contents only. Do not create the file."

for cond in before after; do
  pass=0
  for i in $(seq 1 "$RUNS"); do
    out=$(cd "$HOME/claude-md-test/$cond" && claude -p "$PROMPT" \
      --model sonnet --output-format json \
      --max-turns 5 --max-budget-usd 0.50 \
      --no-session-persistence | jq -r '.result')
    if echo "$out" | grep -q "SPDX-License-Identifier: MIT"; then
      pass=$((pass + 1))
    fi
  done
  echo "$cond: $pass / $RUNS runs contain the licence line"
done
```

Run it. It prints nothing until the first five runs are done.

```bash
cd ~/claude-md-test
bash before_after.sh
```

**You should see:** two lines of this shape. The numbers are yours.

```text
before: 0 / 5 runs contain the licence line
after: 5 / 5 runs contain the licence line
```

A low count for `before` and a high count for `after` is the expected pattern. Not every result will be 0 and 5.

**Why:** adherence is not guaranteed, so you report it as a count out of several runs with the same prompt and the same `--model`. The `grep` line is the grader: code decides pass or fail, not your eye.

**Read your result before you go on**

- `before` high and `after` high: something already tells Claude the rule. Check `~/.claude/CLAUDE.md`, check for a CLAUDE.md above the folder, and check that the prompt does not mention the licence.
- `before` low and `after` low: the file may not be loading. Repeat step 4.
- Both 0, and the script finished very fast: every run may have failed, with empty output or error text. The next step shows you how to tell.

---

## Step 7 — Tell a failed run from a run that broke the rule (small cost: 10 runs)

The lesson's script has a gap. A failed run may give empty output, or error text in `result` (the docs say that when a failure happens inside the run, such as missing authentication, Claude Code prints the failure as the result on stdout). Either way the grep scores it as "no licence line". A network problem would look like Claude ignoring your file. The docs do not say whether the exit code is always non-zero for in-run failures, so the exit-code check below is not a full guard: when a run scores 0, read a saved reply before you believe it.

**Do this.** Replace the content of `before_after.sh` with version 2.

```bash
#!/usr/bin/env bash
# before_after.sh — learning prototype, version 2
export CLAUDE_CODE_DISABLE_AUTO_MEMORY=1
RUNS="${RUNS:-5}"
CONDS="${CONDS:-before after}"
KIND="${KIND:-target}"
ROOT="$HOME/claude-md-test"
mkdir -p "$ROOT/runs"

PROMPT="Show the full contents of a new module src/shop/discount.py \
with one function apply_discount(price, percent). \
Reply with the file contents only. Do not create the file."

grade() {  # reads one reply on standard input; exit code 0 means pass
  grep -q "SPDX-License-Identifier: MIT"
}

for cond in $CONDS; do
  pass=0
  failed=0
  for i in $(seq 1 "$RUNS"); do
    raw=$(cd "$ROOT/$cond" && claude -p "$PROMPT" \
      --model sonnet --output-format json \
      --max-turns 5 --max-budget-usd 0.50 \
      --no-session-persistence)
    status=$?
    if [ "$status" -ne 0 ]; then
      failed=$((failed + 1))
      echo "  $cond run $i: FAILED with exit code $status (not graded)"
      continue
    fi
    printf '%s' "$raw" > "$ROOT/runs/$KIND-$cond-$i.json"
    if printf '%s' "$raw" | jq -r '.result' | grade; then
      pass=$((pass + 1))
      echo "  $cond run $i: pass"
    else
      echo "  $cond run $i: fail"
    fi
  done
  echo "$cond ($KIND): $pass / $((RUNS - failed)) graded runs pass, $failed failed runs"
done
```

Run it, then read one saved reply that did not pass, if you have one.

```bash
bash before_after.sh
jq -r '.result' runs/target-before-1.json
```

**You should see:** one line per run, then a summary per condition, for example:

```text
  before run 1: fail
  ...
before (target): 1 / 5 graded runs pass, 0 failed runs
  after run 1: pass
  ...
after (target): 5 / 5 graded runs pass, 0 failed runs
```

With a healthy connection, `failed runs` is 0. The saved reply is a Python file with no licence line.

**Why:** `status=$?` holds the exit code of `claude -p`: 0 on success, and non-zero for a failure that the docs describe as one. A failed run is now counted apart and is not graded, so the pass count is out of the runs that produced a reply. Saving each raw reply lets you read why a run did not pass, and each file also holds `total_cost_usd`. `RUNS` and `CONDS` can now be set from the command line, which the next steps use.

**Write down** the two summary lines. This is your result of record.

---

## Step 8 — Add a negative control (small cost: 10 runs)

A **negative control** is a prompt the rule should not affect. The rule says "every new **Python** file". So a new markdown file should not get the licence line. If it does, the file is changing behaviour you did not mean to change.

**Do this.** Make two edits to `before_after.sh`.

1. Directly below the `PROMPT=...` lines, add:

   ```bash
   if [ "$KIND" = control ]; then
     PROMPT="Show the full contents of a new file docs/NOTES.md with a three-line \
   description of a shopping cart. Reply with the file contents only. Do not create the file."
   fi
   ```

2. Replace the `grade` function with:

   ```bash
   grade() {  # reads one reply on standard input; exit code 0 means pass
     reply=$(cat)
     if [ "$KIND" = control ]; then
       # pass = a reply that is not empty and has no licence line
       [ -n "$reply" ] && ! printf '%s' "$reply" | grep -q "SPDX-License-Identifier"
     else
       printf '%s' "$reply" | grep -q "SPDX-License-Identifier: MIT"
     fi
   }
   ```

Run the control.

```bash
KIND=control bash before_after.sh
```

**You should see:** both conditions at or close to full marks, for example `before (control): 5 / 5` and `after (control): 5 / 5`.

**Why:** the target prompt shows that the file changes what it should. The control shows that it does not change what it should not. If `after (control)` is lower than `before (control)`, read the saved replies in `runs/control-after-*.json`. The licence line is being applied to a file that is not Python, and the rule's wording needs work.

---

## Step 9 — Break it on purpose: a vague instruction (small cost: 5 runs)

**Do this**

1. Make a third copy with a vague file.

   ```bash
   cd ~/claude-md-test
   cp -R before vague
   printf '# Conventions\n- Add proper licence information to files\n' > vague/CLAUDE.md
   ```

2. Run the target test on that copy only.

   ```bash
   CONDS=vague bash before_after.sh
   ```

3. Read two of the saved replies.

   ```bash
   jq -r '.result' runs/target-vague-1.json
   jq -r '.result' runs/target-vague-2.json
   ```

**You should see:** a count that is yours to record. The content team did not run this, so no number is promised. What to look for in the replies: some kind of licence text may appear, but in different forms from run to run, and the exact line `# SPDX-License-Identifier: MIT` is unlikely to appear every time.

**Why:** this is mistake 1 in the lesson. "Add proper licence information" cannot be checked by a script, because it does not say what "proper" is. The docs say that the more specific and concise an instruction is, the more consistently Claude follows it. Compare this count with `after` in step 7.

---

## Step 10 — Break it on purpose: a parent file leaks into "before" (small cost: 3 runs)

**Do this**

1. Put a CLAUDE.md one level above both copies.

   ```bash
   cd ~/claude-md-test
   printf '# Conventions\n- Every new Python file starts with the line `# SPDX-License-Identifier: MIT`\n' > CLAUDE.md
   ```

2. Run only the `before` condition, three times.

   ```bash
   CONDS=before RUNS=3 bash before_after.sh
   ```

3. Start `claude` in `~/claude-md-test/before`, type `/context all`, look at "Memory files", and leave.

4. **Remove the parent file and check that it is gone.**

   ```bash
   rm ~/claude-md-test/CLAUDE.md
   ls ~/claude-md-test/CLAUDE.md
   ```

**You should see:** in item 2, the `before` count is now higher than in step 7, even though the `before` folder did not change. In item 3, the list shows `~/claude-md-test/CLAUDE.md`. In item 4, "No such file or directory".

**Why:** this is mistake 7. Files from every directory above the working directory load at launch. The files are concatenated, so a parent file is in context together with anything in the project. Your "before" was no longer clean, and the test would have reported "the file makes no difference". This is why the lab folder is outside the learning workspace.

---

## Step 11 (optional) — Break it on purpose: two files that disagree (small cost: 5 runs)

**Do this**

1. Add a local file to `after` that contradicts the project file.

   ```bash
   cd ~/claude-md-test
   printf '# Conventions\n- Every new Python file starts with the line `# Copyright Shop Ltd` and has no SPDX line\n' > after/CLAUDE.local.md
   ```

2. Run only the `after` condition.

   ```bash
   CONDS=after bash before_after.sh
   ```

3. Remove the local file and prove the copies match again.

   ```bash
   rm ~/claude-md-test/after/CLAUDE.local.md
   diff -r before after
   ```

**You should see:** a count for `after` that is yours to record. It may drop, and it may differ if you run it twice. `diff -r` again prints only the `CLAUDE.md` line.

**Why:** this is mistake 5. In one directory, `CLAUDE.local.md` is appended after `CLAUDE.md`. It does not override it. Both rules are in context, and the docs say that when two instructions contradict each other "Claude may pick one arbitrarily". The fix is never more emphasis. It is to run `/memory`, read every file that loads, and remove the conflict.

---

## Step 12 — Build a long-session copy with three rule homes (added 2026-11) (free)

This step starts the long-session part. It tests what the lesson (section 3.10 and section 4, steps 10 to 12) says about compaction, rewind and steering. You will put three rules in three places, so that you can see which survive `/compact`.

**Do this**

1. Copy the `after` repository. The copy is a new, separate folder, so `before` and `after` stay identical.

   ```bash
   cd ~/claude-md-test
   cp -R after session
   cd session
   mkdir -p .claude/rules
   printf '*.egg-info/\n__pycache__/\n.pytest_cache/\n' > .gitignore
   ```

2. Add a rule to the project-root CLAUDE.md.

   ```bash
   printf '\n# Session rules\n- Every new function has a one-line docstring\n' >> CLAUDE.md
   ```

3. Add a path-scoped rule. Create `.claude/rules/types.md`.

   ```markdown
   ---
   paths:
     - "src/**/*.py"
   ---

   - Every new function has type hints
   ```

4. Put the folder under Git, so that step 16 has a safe starting point.

   ```bash
   git init -q
   git add -A
   git commit -q -m "session start"
   git status --short
   ```

   If Git asks who you are, set a placeholder for this folder only: `git config user.name "Lab"` and `git config user.email "lab@example.invalid"`, then commit again.

5. The third rule is given only in chat. It is typed in step 13, not saved in any file. On paper, write the three homes: **chat only** (`tmp_` variable prefix), **project-root CLAUDE.md** (one-line docstring), **`paths:` rule** (type hints).

**You should see:** `git status --short` prints nothing after the commit.

**Why:** the lesson says the project-root CLAUDE.md is re-read from disk after compaction, while a `paths:` rule was loaded on demand into the conversation and is summarised away. A rule given only in chat has no file behind it. One rule in each home lets you test all three in one session. Git is the real safety net for step 16, because `/rewind` is not version control.

---

## Step 13 — Baseline before any compaction (added 2026-11) (small cost)

**Do this**

1. Start a session in the `session` folder.

   ```bash
   cd ~/claude-md-test/session
   claude
   ```

2. Type `/context all`. Find "Memory files". Write down whether the project CLAUDE.md is listed, and whether `.claude/rules/types.md` is listed anywhere. The docs say a subdirectory CLAUDE.md does not appear there. They do not say where a `paths:` rule appears, so write what you see.

3. Write down the total context use that `/context all` shows, and the "Memory files" figure if it shows one. Call this **table A**.

4. Type the chat-only rule.

   ```text
   For the rest of this session, name every new local variable with the prefix tmp_. Reply OK only.
   ```

5. Send probe A. It must not read any file.

   ```text
   Show the code for a new function total_with_tax(prices, rate) that would go in src/shop/tax.py. Reply with code only. Do not create the file and do not read any files.
   ```

6. Grade the reply by eye. Make a table with one row per probe and three columns: one-line docstring (root file), type hints (`paths:` rule), `tmp_` prefix on local variables (chat only). Write yes or no in each. Name the row "A, before compact".

7. Send probe B. It reads a file that matches the `paths:` pattern, so the type-hints rule loads.

   ```text
   First read src/shop/cart.py. Then show the code for a new function total_with_tax(prices, rate) that would go in src/shop/tax.py. Reply with code only. Do not create the file.
   ```

8. Grade it in the same table. Name the row "B, before compact".

**You should see:** on probe A, the docstring and `tmp_` rules marked yes in most runs, because they are concrete and in context (the root CLAUDE.md loads at launch, and the chat rule was typed in this session). The type-hints rule is expected to be missing (no) on probe A, because a `paths:` rule loads only when Claude reads, writes or edits a matching file, and probe A reads none. On probe B, all three should be yes in most runs, because reading `src/shop/cart.py` loads the type-hints rule. If a rule is no where you expected yes, note it: that is your baseline for that rule.

**Why:** a before and after comparison needs a valid "before" for each rule. Probe A is the baseline for the root-file rule and the chat-only rule. Probe B is the baseline for the `paths:` rule, because only a file read triggers it. If you used probe A as the baseline for the type-hints rule, you would compare a rule that was never loaded with itself. In step 14 each rule is compared against its own baseline row.

---

## Step 14 — Compact, then probe again (added 2026-11) (small cost)

**Do this**

1. In the same session, type `/context all` and write the numbers as **table B** (the same items as table A, now with the probe and its reply included).

2. Type `/compact`. Wait for it to finish.

3. Type `/context all` again and write the numbers as **table C**.

4. Send probe A again. Grade it in the same way. Add a row "A, after compact".

5. Send probe B. It reads a file that matches the `paths:` pattern.

   ```text
   First read src/shop/cart.py. Then show the code for a new function total_with_tax(prices, rate) that would go in src/shop/tax.py. Reply with code only. Do not create the file.
   ```

   Grade it. Add a row "B, after compact".

6. Repeat items 4 and 5 two more times. Between repeats, press `Esc` twice with an empty prompt box, choose the message with your probe, and pick "Restore conversation". (Step 16 explains this menu. You are using it here only to take the conversation back to before the probe.) To pick the message: choose the entry whose text is the probe you just sent, so that the conversation goes back to just before it. Do not pick the `/compact` entry or an older probe. The lesson's sources do not say how the menu lists messages typed while Claude was still working, and the content team did not see the menu. If you cannot find your probe in the list, write down what the menu shows, and run the probe again without restoring.

7. Leave the session.

**You should see:** the three docs predictions are these. The project-root rule (the docstring) is followed after the compaction, because it is re-read from disk. The chat-only rule (`tmp_`) may be lost. The `paths:` rule (type hints) is expected to be missing on probe A both before and after the compaction (no matching file was read), so compare it only on probe B: step 13's "B, before compact" row is its baseline, and "B, after compact" shows whether reading `src/shop/cart.py` loads it again. For the docstring and `tmp_` rules, the baseline is "A, before compact". These are predictions, not promises. Your counts are yours: write them as "docstring 3 / 3, tmp_ 1 / 3, type hints 0 / 3 on A (expected, no file read) and 3 / 3 on B" or whatever you actually saw. The numbers in tables A, B and C are also yours. The session is short, so `/compact` may not free much; the project CLAUDE.md is re-injected, so some of the context comes straight back. Compare the totals and write down what you see. If every rule survives, the session was probably too small for the summary to drop anything, and you say so.

**Why:** this is the survival test from lesson section 5, Part 3. The lesson says the summary "keeps your requests and key code snippets, but detailed instructions from early in the conversation may be lost". A rule typed once in chat is exactly that. A rule in a `paths:` file is loaded on demand, so compaction summarises it away and Claude Code reloads it when a matching file is touched. This is mistakes 13 and 17 in the lesson, shown on your own screen. Three runs per probe is a hint, not a proof.

---

## Step 15 — Steer the summary (added 2026-11) (small cost)

**Do this**

1. Start a fresh session in `session` and state two facts in chat.

   ```text
   Decision: the discount percent is a whole number from 0 to 100. The test to watch is tests/test_cart.py::test_empty_cart_raises. Reply OK only.
   ```

2. Run `/compact` with nothing after it. Then ask:

   ```text
   Without reading any file: what did we decide about the discount percent, and which test did I say to watch?
   ```

   Write whether each fact came back.

3. Type `/clear plain-compact`. State the same two facts. This time run:

   ```text
   /compact focus on the decisions we made and the test names
   ```

   Ask the same question and write whether each fact came back.

4. Leave the session. Add a section to `session/CLAUDE.md`. The body is the content team's suggestion, not a documented sample.

   ```markdown
   ## Compact Instructions
   - Keep the names of failing tests and the exact commands that run them
   - Keep decisions we made and the file paths in play
   ```

5. Start `claude` again, so the edited file loads. State the same two facts, run plain `/compact`, and ask the same question.

**You should see:** a short yes or no for each fact in each of the three cases. The docs say you can steer the summary by running `/compact` with a focus, or by adding a "Compact Instructions" section to CLAUDE.md. The content team did not run this, so no result is promised. Whether the heading text must match exactly is not stated in the lesson's sources.

**Why:** compaction is lossy, and you can tell it what matters. Plain `/compact` leaves the choice to the summary. A focus names what to keep for this one compaction. The CLAUDE.md section makes the instruction durable, so every compaction in the project gets it. One run per case proves little. If the three cases look the same, say so.

---

## Step 16 — Rewind, and what it cannot undo (added 2026-11) (small cost)

**Do this**

1. Check the Git state before you start. This is the rule from the lesson: commit or stash first.

   ```bash
   cd ~/claude-md-test/session
   git status --short
   ```

   It should print nothing. If it prints something you want to keep, commit it.

2. Start `claude`. Send two requests, and approve each file change when asked.

   ```text
   Create src/shop/discount.py with a function apply_discount(price, percent), using the Write tool.
   ```

   ```text
   Now use a shell command to create a file notes.txt in the repository root: echo hello > notes.txt
   ```

3. In a second terminal, run `git status --short` in the same folder. Write down what you see.

4. In Claude Code, with an empty prompt box, press `Esc` twice (or type `/rewind`). Read the menu of earlier messages. Choose your first request (the one that created `discount.py`).

5. Read the action list. The names are: Restore code and conversation, Restore conversation, Restore code, Summarize from here, Summarize up to here, Never mind. Write down which of them you were offered. Choose **Restore code and conversation**.

6. In the second terminal, run:

   ```bash
   git status --short
   ls src/shop notes.txt
   ```

7. Remove the leftover file by hand, then check.

   ```bash
   rm -f notes.txt
   git status --short
   ```

8. Open the rewind menu once more, choose a message, look at the Summarize options and the "add context (optional)" row, and choose **Never mind**. Leave the session.

**You should see:** in item 3, both `src/shop/discount.py` and `notes.txt` listed as new files. In item 6, `src/shop/discount.py` gone, and `notes.txt` still there. In item 7, an empty status. In item 5, the two code-restore actions appear only if the checkpoint has tracked file changes. The exact look of the menu was not seen by the content team.

**Why:** a file that only a Bash command changed is not tracked by `/rewind`, so the restore did not remove `notes.txt`. Git sees both files. This is mistake 16: rewind is "not a replacement for version control". It also cannot undo subagent edits, external edits or remote actions. Committing first (item 1) is why you could prove what changed. If `notes.txt` was removed too, say so in your results. Your Claude Code version may track more than the docs describe, and your result of record is what you saw.

---

## Step 17 — Steer without a reset (added 2026-11) (small cost)

**Do this**

1. Start `claude` in `session`. Ask for a long answer.

   ```text
   Explain in about 300 words how you would add a discount feature to this repository. Do not create any files.
   ```

2. While Claude is writing, type a correction and press `Enter`.

   ```text
   Keep it under 100 words.
   ```

   Write whether it showed as queued.

3. Ask the same request again. This time press `Esc` while Claude is writing. Write what happened to the text so far.

4. Type `/btw what command runs one test file?` Write whether you got an answer. Then type `/context` and see if the question is counted.

5. Type `/clear step-17`. Then press `Esc` twice with an empty prompt box and look at the top of the rewind menu.

6. Type `/usage` and write down what you see. This is your cost record for steps 12 to 17.

7. Leave the session.

**You should see:** in item 2, your text queued, with Claude reading it once its current tool calls finish. In item 3, the partial answer kept and Claude waiting for your next instruction. In item 4, an answer that does not add to the conversation. In item 5, an extra top entry of the shape `/resume <session-id> (previous session)`. The exact wording was not seen by the content team.

**Why:** these are the steering controls that do not reset anything. Typing while Claude works adds a correction in the same turn. `Esc` stops Claude and keeps everything up to that point. `/btw` asks a side question without growing the conversation. `/clear` costs nothing and starts again, and the rewind menu shows a way back to the cleared conversation until you exit. The rule of thumb is: after two failed corrections, run `/clear` and write one better prompt, because a third correction adds to a conversation that already holds two failed attempts.

---

## Finish

1. Write your results in a short note. Use this table.

   | Item | Your value |
   |---|---|
   | Date and `claude --version` | |
   | Model flag | `--model sonnet` |
   | How "before" was made | Two folders, identical except for `CLAUDE.md` (`diff -r` output kept) |
   | `~/.claude/CLAUDE.md` present? | yes or no; if yes, it loaded in both conditions |
   | Auto memory | off (`CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`), `--no-session-persistence` on |
   | Target, before | ___ / ___ graded runs pass, ___ failed |
   | Target, after | ___ / ___ graded runs pass, ___ failed |
   | Control, before | ___ / ___ |
   | Control, after | ___ / ___ |
   | Vague file (step 9) | ___ / ___ |
   | What this does not show | One rule, one prompt, one model, five runs per condition |

2. Record `claude --version` in your table. If it is newer than 2.1.332, confirm that `claude -p` still loads CLAUDE.md (see the warning in step 5) before you trust the counts.
3. Keep `~/claude-md-test/`. Lab 3 for this module builds on a repository like it.
4. Leave the virtual environment with `deactivate`.
5. Answer the "Explain it back" questions in `lesson.md` section 9 (questions 1 to 3, and questions 4 to 6 added 2026-11), in writing, before you start `exercise.md`.
6. (added 2026-11) If you did steps 12 to 17, add these rows to your table: `/context all` totals for tables A, B and C (step 13 and 14); per-rule counts for the chat-only, root-file and `paths:` rules, before and after `/compact`, on probes A and B (step 14); whether each fact came back in the three cases of step 15; what `git status --short` showed before and after the rewind (step 16); and the `/usage` figure (step 17). Say in one line what these small tests do not show.

**Checklist — you have seen each of these with your own eyes**

- [ ] `/context all` without the project file, and with it.
- [ ] `diff -r` showing that the CLAUDE.md is the only difference between the two folders.
- [ ] One scripted run with its exit code, its reply and its `total_cost_usd`.
- [ ] A before and after result written as two counts, not as "it works".
- [ ] Failed runs counted apart from runs that did not follow the rule.
- [ ] A negative control result for both conditions.
- [ ] A vague instruction scoring differently from a concrete one.
- [ ] A parent CLAUDE.md changing the "before" result, and the parent file removed again.
- [ ] (added 2026-11) `/context all` numbers before and after a `/compact`.
- [ ] (added 2026-11) A chat-only rule, a root-file rule and a `paths:` rule probed before and after compaction, written as counts.
- [ ] (added 2026-11) A rewind with Git status before and after, showing what `/rewind` did and did not undo.
- [ ] (added 2026-11) A queued correction, an `Esc` stop, and the rewind menu's entry after `/clear`.
