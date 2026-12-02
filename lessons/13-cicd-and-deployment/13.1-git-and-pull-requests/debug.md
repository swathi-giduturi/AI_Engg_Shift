# Debug task 13.1: Five broken Git sessions (Cases 4 and 5 added 2026-11, deepening)

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

**Time:** 20 to 30 minutes. **Cost:** nothing. No API key, no environment variables.

Below are two shell scripts. The first builds `case1` to `case3`; the second (in the "Cases 4 and 5" section) builds `case4` and `case5`. Each repository contains a Git mistake of the kind described in the lesson. The scripts run without stopping, so each repository looks fine at first glance. Your job is to find what went wrong in each, say why, and show the correct sequence of commands.

## Setup

1. Make an empty, throwaway folder that is not inside another Git repository. Save the script below as `setup_debug.sh` inside it.
2. Run `sh setup_debug.sh`. Git may print messages, including error-looking ones. That is part of the task: read them.
3. You will get three folders: `case1`, `case2`, `case3`. The second script, in the "Cases 4 and 5" section below, gives `case4` and `case5`.

```sh
#!/bin/sh
# setup_debug.sh: builds three small repositories. Throwaway use only.

setup_repo() {
  mkdir "$1" && cd "$1" || exit 1
  git init -b main
  git config user.name "Practice Learner"
  git config user.email "learner@example.com"
  printf 'def average(nums):\n    return sum(nums) / len(nums)\n' > calc.py
  printf 'notes\n' > notes.txt
  git add .
  git commit -m "Add calc and notes"
}

# Case 1: add handling for an empty list
(
  setup_repo case1
  printf 'def average(nums):\n    if not nums:\n        return 0\n    return sum(nums) / len(nums)\n' > calc.py
  printf 'handle empty list\n' >> notes.txt
  git add notes.txt
  git commit -m "Handle empty list in average"
)

# Case 2: two branches change the same line, then merge
(
  setup_repo case2
  git switch -c branch-a
  printf 'def average(nums):\n    return round(sum(nums) / len(nums), 2)\n' > calc.py
  git add .
  git commit -m "Round the average"
  git switch -
  printf 'def average(nums):\n    return float(sum(nums)) / len(nums)\n' > calc.py
  git add .
  git commit -m "Return a float"
  git merge branch-a
  git add .
  git commit -m "Merge branch-a"
)

# Case 3: remove the last local commit, keep a new note
(
  setup_repo case3
  printf 'print("debug")\n' >> calc.py
  git add .
  git commit -m "Add debug print"
  printf 'TODO: handle rounding\n' >> notes.txt
  git reset --hard HEAD~1
)
```

## Symptoms

**Case 1** (`cd case1`)

The author says: "I fixed the empty-list crash and committed it." A teammate who gets only the commits says the crash is still there.

- `git show --stat HEAD` does not list the file you expected.
- `git status` is not clean.

**Case 2** (`cd case2`)

The author says: "I merged branch-a, all done." Then:

- `python -c "import calc"` fails with a Python syntax-type error (Python may name a more specific type, for example `IndentationError`; that these belong to one family is not yet sourced in resources.md).
- `git status` reports a clean working tree, so Git sees nothing wrong.
- The commit log shows a merge commit.

**Case 3** (`cd case3`)

The author wanted to drop only the "Add debug print" commit and keep a new `TODO: handle rounding` line they had just written in `notes.txt`.

- The debug print is gone, as hoped.
- `notes.txt` does not contain the TODO line.
- `git status` is clean and `git log --oneline` has one commit.

## Cases 4 and 5 (added 2026-11, deepening)

Two more broken sessions, on the material added in the deepening. Save this as `setup_debug_extra.sh` in a **new** empty throwaway folder (not inside another repository) and run `sh setup_debug_extra.sh`. It builds `case4` and `case5`, plus a file `check4.py` next to them. Cost: nothing.

```sh
#!/bin/sh
# setup_debug_extra.sh: builds two small repositories. Throwaway use only.

setup_repo() {
  mkdir "$1" && cd "$1" || exit 1
  git init -b main
  git config user.name "Practice Learner"
  git config user.email "learner@example.com"
}

# Case 4: find the first failing state with a script
(
  setup_repo case4
  for v in "good 1" "good 2" "fail 3" "fail 4"; do
    printf '%s\n' "$v" > state.txt
    git add .
    git commit -m "state: $v"
  done
)
printf 'import sys\ntext = open("state.txt").read()\nif "good" in text:\n    sys.exit(0)\nsys.exit(-1)\n' > check4.py

# Case 5: a hotfix on top of an old version
(
  setup_repo case5
  printf 'v1\n' > app.txt
  git add .
  git commit -m "v1"
  printf 'v2\n' > app.txt
  git add .
  git commit -m "v2"
  git switch --detach HEAD~1
  printf 'hotfix\n' > hotfix.txt
  git add .
  git commit -m "Hotfix on old version"
  git switch main
)
```

Note: `setup_debug_extra.sh` (Cases 4 and 5) has not been run by the content team. If it fails, check the current Git docs listed in resources.md.

**Case 4** (`cd case4`)

The author runs `git bisect start HEAD HEAD~3 --` and then `git bisect run python ../check4.py`. They expected Git to name the first commit whose `state.txt` stops saying "good". Instead:

- The run stops with an error that mentions an exit code.
- No first bad commit is named.
- The repository is left in the middle of a bisect session.

**Case 5** (`cd case5`)

The author says: "I made the hotfix commit on top of v1 and then went back to `main`. Where did it go?"

- `hotfix.txt` is not in the folder.
- `git branch` lists only `main`, and `git log --oneline` on `main` shows `v2` and `v1`.
- The commit was made, and `git switch main` ran without error.

## Your task

For each case:

1. Find the cause, and name which lesson mistake it matches (lesson section 8).
2. Fix the repository using only commands from the lesson, adding a new commit where needed (do not rewrite history in cases 1 and 2).
3. Write the correct command sequence the author should have used.
4. State what, if anything, cannot be recovered, and why.
5. Say how you would check the fix worked.

Check your answers against `solution.md` only after you have written yours.
