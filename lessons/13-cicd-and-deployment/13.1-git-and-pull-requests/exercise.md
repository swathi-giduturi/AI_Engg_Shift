# Exercise 13.1: Two features, one conflict, three bad changes

Not run by the content team — if a step fails, check the current official docs listed in resources.md. (This covers the Part 1 command flow and the Part 2 drill steps. `setup_drill.sh` was run only to build the fixture.)

**Time:** 45 to 60 minutes. **Cost:** nothing. No model call, no API key. Everything stays on your machine.

## Goal

Starting from an empty folder, build a tiny Python price calculator in Git. Two people (you, on two branches) add different features to the same function. Merge them, resolve the conflict so both features work, push to a local "remote", then deal with three bad changes using the right undo command for each.

This is different from the lab: here you write the code, and you choose the commands.

## Setup

- Git installed (`git --version`) and Python from topic 1.1. Standard library only.
- Environment variables: none. Do not put a real secret in any file.
- A new throwaway folder named `price-calc`, and next to it a bare folder named `price-calc-remote.git` to act as the remote. Requirements 1 to 9 push only to that local folder. Requirement 10 (the pull request) needs a free GitHub account and a throwaway **private** repository, and is marked **NEEDS YOUR APPROVAL**: do not push or let an assistant push until you have approved. Optional: the GitHub CLI (`gh`), or use the web route.

## The program

`prices.py` has one function:

```text
total(items) -> number
```

- `items` is a list of dictionaries, each with `"price"` (a number) and `"qty"` (a whole number).
- The first version returns the sum of `price * qty` over all items.

`check_prices.py` is a plain script, with no libraries, that imports `total`, uses `assert` to check results, and prints `OK` at the end. You write it. Run it with `python check_prices.py`.

## Requirements

1. **Repository.** Create `price-calc` with `main` as the first branch, set a name and email for this repository only, and add a `.gitignore` that lists `.venv` and `.env`. Create a `.venv` folder and a `.env` file with a fake value to prove Git leaves them out.
2. **First commit on `main`.** `.gitignore`, `prices.py` (first version) and `check_prices.py` (one or two asserts for the first version), committed with a clear message. The check must print `OK`.
3. **Branch `add-discount`.** Change `total` so it accepts `discount=0.0` (a fraction, so `0.1` is ten percent off) and applies it to the subtotal. Update the check. Commit on that branch.
4. **Branch `add-tax`,** made from the first commit on `main`, not from `add-discount`. Change `total` so it accepts `tax=0.0` (a fraction added on top). Update the check. Commit.
5. **Merge both into `main`.** Merge one branch first (it should not conflict). Merge the second. Resolve any conflict so that `total(items, discount=0.1, tax=0.2)` applies both: subtotal, then discount, then tax. The check must cover all three cases (neither, discount only, tax only) and the combined case, and must print `OK`. No conflict marker may remain in any file.
6. **Push.** Connect `price-calc` to the bare folder and push `main` and one of the topic branches.
7. **Bad change A (staged, not committed).** Edit `prices.py` to add a stray line, stage it, then undo it. The tree must be clean and the stray line gone from the file and the index. Show this with `git status`.
8. **Bad change B (committed, only on your machine).** Make a commit named "Debug hack" that makes `total` return `0`. Before you undo it, make a backup branch. Remove the commit from `main` so the check passes again and the log has no trace of it on `main`. Then show that you could get it back.
9. **Bad change C (committed and pushed).** Make a second "Debug hack" commit with the same fault, push it, then undo it in the way that is right for shared work. Push the undo.
10. **Pull request: NEEDS YOUR APPROVAL.** Create a throwaway private repository on GitHub (for example `price-calc-pr`). Your `origin` already points at the local bare folder, so add the GitHub repository as a **second remote** with a different name (for example `git remote add github <url>`). Do not push your final `main`: `add-discount` is already merged into it (Requirement 5), so a pull request from `add-discount` would have nothing to compare. Instead, give GitHub an older `main` as the base: find the SHA of your first commit (`git log --oneline`) and push only that commit as `main` (`git push github <first-commit-sha>:refs/heads/main`). Then push the topic branch (`git push github add-discount`) and open a pull request with base `main` and compare `add-discount`, with a title and a description that says why. (Alternative: make a fresh topic branch off your final `main`, add one new commit to it, push `main` and that branch to `github`, and open the pull request from the fresh branch.) Do not push real secrets; `.env` and `.venv` stay ignored. If you have no GitHub account, you cannot do this requirement. Say so plainly: the roadmap outcome "open a pull request" is then only partly met. Record it as a gap in your notes and revisit it once you have an account (CLAUDE.md section 8). Do not mark the topic complete until it is done.

## Constraints

- Never commit directly to `main` except the first commit, the merges, and the "Debug hack" commits in B and C.
- No `.venv`, `.env` or secret-like value in any commit.
- Use `git reset --hard` only after a backup branch exists.
- Do not rewrite or delete anything that has been pushed.
- Use only the commands from lesson.md and the lab, plus read-only viewing commands such as `git log --oneline`.

## How to check it works

Run these and compare with what you expect.

1. `python check_prices.py` prints `OK` on `main` at the end.
2. In `prices.py`, search for the characters `<<<<<<<`, `=======` and `>>>>>>>`. None should appear. (Your editor's search will do.)
3. `git status` reports a clean working tree and `git status` never listed `.venv` or `.env` as untracked after step 1.
4. `git log --oneline` on `main` shows: first commit, both feature commits (or merge of them), the merge commit for the conflict, the "Debug hack" commit from C and its revert, and does not show the "Debug hack" commit from B.
5. `git branch` lists your backup branch, and `git log --oneline backup` shows the B hack commit.
6. `git -C ../price-calc-remote.git log --oneline main` shows the C hack commit and its revert. This proves history of pushed work was kept.
7. The pull request page shows base `main`, compare `add-discount`, your title and description (or you have recorded the gap for having no account).
8. Check by hand: `total([{"price": 10.0, "qty": 2}, {"price": 5.0, "qty": 1}], discount=0.1, tax=0.2)` should be `27.0` (round to two places when comparing).

## Stretch (optional)

Set `git config merge.conflictStyle diff3` for this repository, repeat the conflict on two new branches, and write down what the extra section shows.

---

## Part 2: Release drill: find it, fix it, backport it, ship it (added 2026-11, deepening)

**Time:** 60 to 75 minutes. **Cost:** nothing. No model call, no API key, no environment variables. Everything, including every push, goes to a bare folder on your machine. Do Part 1 first. Do not read `solution.md` Part 3 until you have tried this.

### Goal

A small Python function shipped in release 1.0.0 with a bug. You will find the commit that introduced it with `git bisect run` and a script you write, fix it, hold a rebased branch safely with `--force-with-lease`, backport the fix to the release with `cherry-pick -x`, tag a patch release, and write four short answers about merge method, CODEOWNERS and a leaked key.

### Setup

Save this as `setup_drill.sh` in an empty folder that is not inside another repository, then run `sh setup_drill.sh`. It builds `release-drill` (6 commits, an annotated tag `v1.0.0`) and a bare `release-drill-remote.git`. It is plain setup, not the exercise. Do not read the commit contents before you bisect: that is the point.

```sh
#!/bin/sh
# setup_drill.sh: throwaway use only.
set -e
git init --bare -b main release-drill-remote.git
git init -b main release-drill
cd release-drill
git config user.name "Practice Learner"
git config user.email "learner@example.com"
mkdir docs

printf '__pycache__/\n.venv\n.env\n' > .gitignore
printf 'def apply(price, pct):\n    return price - price * pct / 100\n' > discount.py
git add .
git commit -q -m "c1: add apply"

printf 'def apply(price, pct):\n    return price - price * pct / 100\ndef helper(\n' > discount.py
git add .
git commit -q -m "c2: wip helper"

printf 'def apply(price, pct):\n    return price - price * pct / 100\n' > discount.py
git add .
git commit -q -m "c3: remove wip helper"

printf 'def apply(price, pct):\n    return price - price * pct\n' > discount.py
git add .
git commit -q -m "c4: simplify apply"

printf '# discount\n' > README.md
git add .
git commit -q -m "c5: add README"
git tag -a v1.0.0 -m "Release 1.0.0"

printf 'Guide\n' > docs/guide.md
git add .
git commit -q -m "c6: add guide"

git remote add origin ../release-drill-remote.git
git push -q --set-upstream origin HEAD
git push -q --tags
git log --oneline
```

Expected: the script ends by printing six commits, `c6` on top. All pushes go to the local bare folder.

### Requirements

1. **A bisect script.** Write `bisect_check.py` in the folder *next to* `release-drill` (not inside it). Run from inside the repo, at whatever commit is checked out, it must: import `apply` from `discount.py` in the current directory (hint: when Python runs a script by path, the first place it looks for imports is the script's folder, not your current folder, so add the current folder to the import path yourself. Source: docs.python.org/3/library/sys.html#sys.path; this fact is not yet in resources.md, so check that page); exit `0` if `apply(100, 10)` is `90.0` (allow tiny float error); exit `1` if it is any other number; exit `125` if the commit cannot be tested because `discount.py` is missing or cannot be imported. It must never exit with 128 or more, and it must never leave an uncaught exception to decide the exit code. Python files it creates must not be committed.
2. **Prove the script by hand.** Check out each of the six commits (`git switch --detach <hash>`), run `python ../bisect_check.py`, and print `echo $?`. Write the six codes in `notes.md`. Return to `main` afterwards.
3. **Bisect.** Run `git bisect start HEAD <first-commit> --` then `git bisect run python ../bisect_check.py`. Record the first bad commit in `notes.md`. Run `git bisect reset`.
4. **Fix on a branch.** Create `fix-discount` from `main`, fix `discount.py`, commit with a Conventional Commits message (`fix: ...`), and push it with an upstream.
5. **Main moves; rebase; lease.** On `main`, add a commit that changes only `docs/guide.md` and push `main`. Rebase `fix-discount` onto `main`. Show that a plain push is refused. Push with `--force-with-lease=fix-discount:<sha>` where `<sha>` is the value you last saw for the remote branch. Never use bare `--force`.
6. **Merge and push `main`.** Bring `fix-discount` into `main` and push.
7. **Stash mid-task.** Before the backport, make an uncommitted edit to `README.md` and create an untracked file `notes.tmp`. Stash both in one entry with a message. Do the backport. Come back and pop. `notes.tmp` must be restored, and must not appear in any commit.
8. **Backport.** Create `release-1.0` from the tag `v1.0.0`. Copy the fix onto it with `cherry-pick -x`. Run the check on it (`python -c "from discount import apply; print(apply(100, 10))"` must print `90.0`). Tag it `v1.0.1` as an annotated tag, and push the branch and the tag.
9. **Four written answers in `notes.md`.**
   - (a) Which SemVer part does the fix bump, and why? Which part would removing the `pct` parameter bump?
   - (b) The PR for `fix-discount` has commits "wip", "fix", "address review". Which merge method do you pick, and what do you lose by it? Name one case where you would pick a different one.
   - (c) Write a `.github/CODEOWNERS` file (made-up owner names like `@example-org/pricing`) so that `discount.py` is owned by one team, everything else by a second team, and `docs/` has no owner. Say who owns `discount.py`, `README.md` and `docs/guide.md`, and what happens to the answer if you reorder the lines. Do not commit real names.
   - (d) A teammate pushed a file containing `FAKE_KEY=not-a-real-key` two commits ago and the branch is shared. List your steps in order and say why deleting the file in a new commit is not enough.

### Constraints

- Python standard library only. No `.venv`, `.env`, `notes.tmp` or key-like value in any commit. (`notes.md` may be committed or not: your choice, but keep the fake key out of it.)
- Never `git push --force`. Never rewrite a commit that someone else could have based work on, except the rebase of `fix-discount` in requirement 5, which only you have.
- Use only commands from the lesson and lab, plus read-only viewing commands.

### How to check it works

1. Your six recorded exit codes are all in the set 0, 1 or 125. At least one commit gives 125, and none gives 128 or more.
2. The commit that `git bisect run` names as the first bad commit exits non-zero when you check it out and run the script by hand, and its parent exits 0. Running the bisect a second time names the same commit. After `git bisect reset` you are back on `main`. (The exact codes and the expected commit are in `solution.md` Part 3: look only after you have your own answer.)
3. `git log --oneline` on `release-1.0` shows the fix commit on top of `c5`, and `git log` for it ends with a line `(cherry picked from commit <hash>)`.
4. `git tag -l` lists `v1.0.0` and `v1.0.1`. `git -C ../release-drill-remote.git tag -l` lists both. `git cat-file -t v1.0.1` prints `tag` (an annotated tag is a tag object).
5. `git stash list` is empty, `notes.tmp` is in the folder, and `git log --oneline --name-only` (a viewing command) never mentions it.
6. On `main`, `python -c "from discount import apply; print(apply(100, 10))"` prints `90.0`.
7. `git push` of `fix-discount` before the lease was refused, and after `--force-with-lease` the remote branch matches yours: `git -C ../release-drill-remote.git log --oneline fix-discount`.
8. Your four answers are in `notes.md`.

### Stretch (optional)

Make `bisect_check.py` print one line saying why it skipped. Then make `release-1.0` the target of a second backport that conflicts, and resolve it with `git cherry-pick --continue`.

---

When done, compare with `rubric.md`, then read `solution.md`.
