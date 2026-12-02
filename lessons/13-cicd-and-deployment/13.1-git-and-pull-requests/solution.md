Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# Solutions 13.1

## Part 1: Exercise reference answer

### The code

`prices.py` after the first commit:

```python
def total(items):
    return sum(item["price"] * item["qty"] for item in items)
```

On `add-discount`:

```python
def total(items, discount=0.0):
    subtotal = sum(item["price"] * item["qty"] for item in items)
    return subtotal * (1 - discount)
```

On `add-tax`:

```python
def total(items, tax=0.0):
    subtotal = sum(item["price"] * item["qty"] for item in items)
    return subtotal * (1 + tax)
```

Both rewrite the `def` line and the return line, which is what guarantees a conflict on the second merge.

Resolved `prices.py` on `main`:

```python
def total(items, discount=0.0, tax=0.0):
    subtotal = sum(item["price"] * item["qty"] for item in items)
    return subtotal * (1 - discount) * (1 + tax)
```

`check_prices.py`:

```python
from prices import total

items = [{"price": 10.0, "qty": 2}, {"price": 5.0, "qty": 1}]

assert round(total(items), 2) == 25.0
assert round(total(items, discount=0.1), 2) == 22.5
assert round(total(items, tax=0.2), 2) == 30.0
assert round(total(items, discount=0.1, tax=0.2), 2) == 27.0
print("OK")
```

Why `round`: money maths with floats can give tiny errors, and comparing with `==` directly can fail. Rounding to two places in the check avoids false failures.

Why the resolution is not "keep one side": keeping either side would pass its own check and silently delete the other feature. Git accepts any staged text, so only your check catches that. The combined assertion is the real test of the resolution.

### The commands

```sh
mkdir price-calc
cd price-calc
git init -b main
git config user.name "Practice Learner"
git config user.email "learner@example.com"
mkdir .venv && touch .venv/placeholder
printf "API_KEY=not-a-real-key\n" > .env
printf ".venv\n.env\n" > .gitignore
git status                      # .venv and .env must not appear
# write prices.py and check_prices.py (first versions)
python check_prices.py
git add .
git commit -m "Add total and first check"

git switch -c add-discount
# edit prices.py and check_prices.py
python check_prices.py
git add .
git commit -m "Add discount to total"

git switch main
git switch -c add-tax           # from main, not from add-discount
# edit prices.py and check_prices.py
python check_prices.py
git add .
git commit -m "Add tax to total"

git switch main
git merge add-discount          # fast-forward: main had no new commits
git merge add-tax               # conflict in prices.py (and likely check_prices.py)
git status                      # "both modified"
# edit the files by hand, remove all markers
python check_prices.py          # must print OK before staging
git add .
git commit -m "Merge add-tax, keeping discount and tax"
```

The first merge is a fast-forward because `main` has no commits of its own since the branches split. No merge commit appears. The second merge has to combine two diverged lines, and both changed the same lines, so Git stops. `check_prices.py` conflicts as well if both branches appended asserts at the same place. Resolve it by keeping both sets of asserts.

Push (local remote, nothing leaves your machine):

```sh
cd ..
git init --bare price-calc-remote.git
cd price-calc
git remote add origin ../price-calc-remote.git
git push --set-upstream origin HEAD         # pushes main
git switch add-tax
git push --set-upstream origin HEAD         # pushes the topic branch
git switch main
```

### Bad change A (staged, not committed)

```sh
printf "# stray\n" >> prices.py
git add .
git restore --staged prices.py   # index only; the stray line is still in the file
git restore prices.py            # working tree from the index; the stray line is gone
git status                       # clean
```

Reason: the change had only travelled as far as the index, so the two `restore` forms cover it. Doing only the first would leave the stray line in your file.

### Bad change B (committed, only local)

```sh
# edit prices.py so total returns 0
git add .
git commit -m "Debug hack"
git branch backup                # safety net before anything destructive
git reset --hard HEAD~1
python check_prices.py           # OK again
git log --oneline                # no Debug hack on main
git log --oneline backup         # Debug hack is here
```

Reason: the commit exists only on your machine, nobody else has it, so rewriting it away with `reset` is acceptable. `--hard` also restores the files, so the check passes. Because `--hard` is destructive, the backup branch comes first. `--mixed` or `--soft` would leave the hack in your files or index.

Recover it from the reflog, if you had not made a backup:

```sh
git reflog                       # find the hash of "Debug hack"
git branch recovered <hash>
```

### Bad change C (committed and pushed)

```sh
# edit prices.py again so total returns 0
git add .
git commit -m "Debug hack"
git push                         # or: git push --set-upstream origin HEAD
git revert --no-edit HEAD
python check_prices.py           # OK
git push
git -C ../price-calc-remote.git log --oneline main
```

Reason: other people may already have the pushed commit. `git revert` adds a new commit that undoes it, so history is kept and they simply receive one more commit. `reset` would remove history that others hold. `git revert` needs a clean working tree, which is why you commit before reverting and do not leave edits lying around.

### Requirement 10: the pull request (NEEDS YOUR APPROVAL)

Do this only after you have approved pushing to a throwaway private GitHub repository. Create an empty repository on GitHub first (web page or `gh repo create`; check the current docs). Replace `<url>` with that repository's URL.

```sh
git remote add github <url>              # a second remote: origin is already the local bare folder
git log --oneline                        # note the SHA of the first commit
git push github <first-commit-sha>:refs/heads/main
git push github add-discount
```

Then open the pull request on the web or with `gh pr create --base main --head add-discount --title "Add discount to total" --body "Lets callers pass discount=0.1 for ten percent off, so prices can be reduced without editing items."`, and check that the page shows base `main`, compare `add-discount`, and your title and description.

Reasoning:

- `git remote add origin ...` fails because `origin` already exists (Requirement 6). A second remote name such as `github` keeps the local bare folder and GitHub apart.
- Requirement 5 fast-forwarded `add-discount` into `main`, so the final `main` already contains `add-discount`. Pushed as the base, it would leave the pull request with nothing to compare.
- Pushing `<sha>:refs/heads/main` sends only the first commit under the name `main`. On GitHub, `main` is then the base and `add-discount` is one commit ahead, which is what a pull request needs. Your local `main` is untouched.
- Alternative: branch off your final `main` (`git switch -c polish main`), add one new commit, push `main` and `polish` to `github`, and open the pull request from `polish`. This also gives the PR a real difference to show.
- `.env` and `.venv` are in `.gitignore`, so no fake secret leaves your machine. If you have no account, record the gap as the requirement says.

### Reasoning summary

| Decision | Reason |
|---|---|
| `git init -b main` | Does not depend on your Git's default branch name. |
| `.gitignore` before the first commit | Anything committed is in history; ignoring afterwards is too late. |
| `add-tax` from `main` | Starting both from the same commit is what makes the changes diverge. |
| Run the check before `git add` in the conflict | Git does not validate your resolution. |
| Backup branch before `--hard` | Recovery without a branch relies on the reflog, which is local and expires. |
| `revert` for pushed work | Adds history, does not rewrite it. |

---

## Part 1B: Exercise Part 2 (release drill) reference answer (added 2026-11, deepening)

### The bisect script

`bisect_check.py`, saved next to `release-drill`, not inside it:

```python
import os
import sys

sys.path.insert(0, os.getcwd())

try:
    from discount import apply
except (SyntaxError, ImportError):
    sys.exit(125)  # cannot test this commit: ask bisect to skip it

result = apply(100, 10)
sys.exit(0 if abs(result - 90.0) < 1e-9 else 1)
```

Why each decision:

- `sys.path.insert(0, os.getcwd())`: when you run `python ../bisect_check.py`, Python puts the script's folder on the path, not the current folder (UNVERIFIED in resources.md: check docs.python.org/3/library/sys.html#sys.path, which describes `sys.path[0]` for a script run by path). Without this line the import would fail on every commit.
- `except (SyntaxError, ImportError)`: commit `c2` ends with `def helper(`, so importing it raises `SyntaxError`. A missing file raises `ModuleNotFoundError`, which should be a subclass of `ImportError` (UNVERIFIED in resources.md: check docs.python.org/3/library/exceptions.html). Both mean "this commit cannot be tested", which is exit code 125.
- Why not let it crash: an uncaught exception exits 1 (resources.md fact 97, docs.python.org interp-lifecycle), which `bisect run` reads as bad. Optionally confirm with `python -c "import no_such_module"; echo $?`. Commit `c2` would then be labelled bad even though it is broken for a different reason. If Git happened to test `c2` (next to the good `c1`), it would name `c2` as the first bad commit, which is wrong. Exit 125 skips it instead.
- Why not `sys.exit(-1)`: that gives 255, and any code of 128 or more aborts the whole bisect.
- `abs(result - 90.0) < 1e-9`: float comparison with a tolerance, as in Part 1.
- `.gitignore` in `c1` already lists `__pycache__/`, so the bytecode Python writes during bisect never gets committed.

### Requirement 2: the six codes

```sh
cd release-drill
git log --oneline                      # note the six hashes
git switch --detach <hash-of-c1>
python ../bisect_check.py; echo $?     # 0
# repeat for c2 .. c6
git switch main
```

Expected, c1 to c6: `0 125 0 1 1 1`. `c1` and `c3` give 90.0. `c2` does not import. `c4`, `c5` and `c6` give `-900`, because `c4` dropped the `/ 100`.

Why `echo $?` right after the script on the same line: `$?` holds the exit code of the last command only.

### Requirement 3: bisect

```sh
git bisect start HEAD HEAD~5 --
git bisect run python ../bisect_check.py
git bisect reset
git status
```

Expected: lines like `Bisecting: N revisions left to test after this (roughly M steps)`, then Git prints the first bad commit, `c4: simplify apply`. After `reset` you are on `main`. Whether Git tests `c2` along the way depends on which midpoints it picks. Either way the answer is `c4`, because `c3` is good and `c4` is bad. The skip code only matters when `c2` is tested, which is why you prove the script by hand first.

### Requirements 4 to 6: fix, rebase, lease, merge

```sh
git switch -c fix-discount
printf 'def apply(price, pct):\n    return price - price * pct / 100\n' > discount.py
git add .
git commit -m "fix: divide pct by 100 in apply"
git push --set-upstream origin HEAD

git switch main
printf 'Guide\nSee README.\n' > docs/guide.md
git add .
git commit -m "docs: extend guide"
git push

git switch fix-discount
git rebase main
git push                                  # refused: not a fast-forward
OLD=$(git rev-parse origin/fix-discount)  # the value you last saw on the remote
git push --force-with-lease=fix-discount:$OLD origin fix-discount
git -C ../release-drill-remote.git log --oneline fix-discount

git switch main
git merge fix-discount                    # fast-forward: main has nothing new
git push
```

Reasoning:

- The rebase replays the fix commit on top of the new `main` commit, which makes a new commit with a new SHA. The remote still holds the old one, so the plain push is refused: the remote branch is not an ancestor of what you send.
- `--force-with-lease=<ref>:<expect>` succeeds only if the remote branch is still `$OLD`. If a teammate had pushed to `fix-discount` meanwhile, it would fail and their commit would survive. Bare `--force` has no such check.
- The rebase is acceptable here only because nobody else has based work on `fix-discount`.
- The merge is a fast-forward because the rebased branch sits directly on top of `main`. No merge commit appears. Add `--no-ff` if you want one.

### Requirements 7 and 8: stash, backport, tag

```sh
printf '\nwip line\n' >> README.md
printf 'scratch\n' > notes.tmp
git stash push -u -m "wip: readme and scratch"
git stash list

git switch -c release-1.0 v1.0.0
git cherry-pick -x fix-discount
python -c "from discount import apply; print(apply(100, 10))"   # 90.0
git log -1                                                       # ends with (cherry picked from commit ...)
git tag -a v1.0.1 -m "Fix discount percent"
git push --set-upstream origin HEAD
git push --tags

git switch main
git stash pop
git stash list                                                   # empty
ls                                                               # notes.tmp is back
```

Reasoning:

- `-u` is needed: without it `notes.tmp` (untracked) stays in the folder and is not in the entry. The README edit alone would have been stashed.
- The branch comes from the tag `v1.0.0`, which is `c5`: the release that shipped with the bug and without `c6`. `cherry-pick` copies only the one fix commit. The pick is clean because the fix touches only the line that `c4` broke.
- `-x` records the source commit, which helps people tracing a backport between public branches.
- Annotated tag (`-a -m`) because tags are meant for releases; `git describe` ignores lightweight tags by default. The tag name is new: never move a tag others may have fetched.
- `git push --tags` is explicit because the pages read do not say whether a plain push sends tags.
- A bug fix with no API change is a PATCH bump, so `1.0.1`.

### Requirement 9: the four answers

**(a)** The fix bumps PATCH (`1.0.0` to `1.0.1`): SemVer says to increment PATCH for backward compatible bug fixes. Removing the `pct` parameter is an incompatible API change, so it bumps MAJOR (to `2.0.0`). With Conventional Commits, `fix:` maps to PATCH, `feat:` to MINOR, and `feat!:` or a `BREAKING CHANGE:` footer to MAJOR. Only adopt that format if a tool reads it.

**(b)** Squash and merge: the three commits become one commit on `main`, which is right for a short-lived branch with noisy commits like "wip". You lose the intermediate commits as separate commits on `main`. Pick a plain merge commit when each commit matters on its own and should be kept; pick rebase and merge for a linear history (note it always creates new SHAs). Avoid squash on long-running branches, where later PRs can conflict with the squashed commits. Pick one method per repository and state it in the README.

**(c)** `.github/CODEOWNERS` (the file must be on the PR's base branch, in `.github/`, the root or `docs/`):

```text
* @example-org/maintainers
discount.py @example-org/pricing
docs/
```

Owners: `discount.py` is `@example-org/pricing`, because "the last matching pattern takes the most precedence". `README.md` is `@example-org/maintainers`, from `*`. `docs/guide.md` has no owner: the last line is a pattern with no owner, which un-owns the path. If `*` is moved to the bottom it matches everything last, so `maintainers` would own all three paths and the other two lines would have no effect. Owners also need `write` access, and they are not requested automatically on draft PRs.

**(d)** In order:

1. Revoke or rotate the key. This may solve the problem without any history rewrite, and it must come first because the key must be assumed seen.
2. Merge or close open PRs, then (only if you also want it out of history, and with a backup) run `git-filter-repo --sensitive-data-removal --invert-paths --path <file>`. It needs version 2.47 or later, and it is a separate tool.
3. Push with `git push --force --mirror origin` (needs the owner's approval). Pushes to `refs/pull/` fail because GitHub marks them read-only, so ask GitHub Support to dereference PRs, run garbage collection and remove cached views.
4. Tell collaborators to rebase, not merge, and not to push from old clones: one merge commit could bring the tainted history back. All affected commit hashes change and signatures are removed.
5. Turn on push protection so the next one is blocked at push time.

A new commit that deletes the file leaves the key in every older commit, and anyone with a clone, a fork, a cached view or a PR that references the old commits still has it. History rewrite is cleanup, not remediation.

### Reasoning summary for Part 2

| Decision | Reason |
|---|---|
| Exit 125 for an untestable commit | Exit 1 would mark it bad; 128+ or 255 would abort the run. |
| Prove the script by hand on all six commits | A wrong script gives a confident wrong answer. |
| `--force-with-lease=<ref>:<sha>` | Fails if anyone else pushed; bare `--force` would not. |
| Rebase only `fix-discount` | Nobody else has built on it. |
| `stash -u` | Untracked files are skipped by default. |
| Release branch from the tag | The release must not receive unrelated later commits. |
| Cherry-pick `-x` | Records where a backport came from. |
| Annotated tag, new name | Tags are for releases; a published tag must not be moved. |

---

## Part 2: Debug task answers

### Case 1: commit without staging (lesson mistake 1)

**Cause.** The script ran `git add notes.txt` only. `calc.py` was edited but never staged, so the commit recorded the notes change and not the fix. `git show --stat HEAD` lists only `notes.txt`, and `git status` shows `calc.py` as modified but not staged. The fix exists only in the author's working tree, which is why the teammate still sees the crash.

**Fix.**

```sh
cd case1
git add calc.py
git commit -m "Handle empty list in calc.py"
```

A new commit is fine; there is no need to rewrite the earlier one.

**What cannot be recovered?** Nothing is lost. The edit was still in the working tree.

**Correct sequence the author should have used:** edit, `git add .` (or `git add calc.py notes.txt`), `git status` to confirm what is staged, then `git commit`.

**Check.** `git status` is clean, and `git show --stat HEAD` lists `calc.py`.

### Case 2: conflict markers committed (lesson mistakes 2 and 3)

**Cause.** `git merge branch-a` stopped with a conflict (the script did not stop on it). The script then ran `git add .` and `git commit`, which tells Git "resolved" without anyone editing the file. Git accepts any staged text, so it committed `calc.py` with the three marker lines inside. That is not valid Python, hence the error. Python reports it as an `IndentationError` ("expected an indented block after function definition on line 1"), because `<<<<<<< HEAD` starts in column 0 right after the `def` line. `IndentationError` should be a subclass of `SyntaxError` (UNVERIFIED in resources.md: check docs.python.org/3/library/exceptions.html), so the symptom wording in debug.md should still hold. `git status` is clean because Git only tracks content, and does not judge it.

**Fix.** Open `calc.py`. It holds:

```text
def average(nums):
<<<<<<< HEAD
    return float(sum(nums)) / len(nums)
=======
    return round(sum(nums) / len(nums), 2)
>>>>>>> branch-a
```

Between `<<<<<<< HEAD` and `=======` is `main`'s text; between `=======` and `>>>>>>> branch-a` is `branch-a`'s. Decide which you want, or combine them, for example:

```python
def average(nums):
    return round(float(sum(nums)) / len(nums), 2)
```

Delete all three marker lines, then:

```sh
python -c "import calc"          # no SyntaxError
git add .
git commit -m "Remove conflict markers, keep float and rounding"
```

**What cannot be recovered?** Nothing is lost: both sides' text was in the file.

**Correct sequence:** `git merge branch-a`, `git status` ("both modified"), edit the file and remove all markers, run the code, then `git add .` and `git commit`. If you want to give up, `git merge --abort` before committing.

**Check.** `python -c "import calc"` works, and no marker lines remain in the file.

### Case 3: `git reset --hard` with uncommitted work (lesson mistake 5)

**Cause.** The script made an uncommitted edit to `notes.txt` and then ran `git reset --hard HEAD~1`. `--hard` overwrites files to match the commit and resets the index, so it dropped the commit and also the uncommitted TODO line. The TODO was never in a commit, so the reflog does not hold it either.

**What cannot be recovered?** The TODO line. You must retype it. The "Add debug print" commit can still be found with `git reflog`, but you did not want it.

**Fix for now.**

```sh
cd case3
printf 'TODO: handle rounding\n' >> notes.txt
git add notes.txt
git commit -m "Add rounding TODO"
```

**Correct sequence the author should have used.** The commit is only on this machine, so `reset` is acceptable. The mode matters. Mixed (the default) leaves the working tree alone:

```sh
git reset HEAD~1                 # commit gone, files untouched, nothing staged
git restore calc.py              # discard the debug print from the working tree
```

`notes.txt` keeps the TODO line. A safer habit, if unsure: run `git branch backup` first. Alternatively, `git revert` is the right tool only if the commit had been shared, and it needs a clean tree.

**Check.** `cat notes.txt` has the TODO line, `calc.py` has no debug print, `git log --oneline` shows one commit.

### Case 4: a bisect script that aborts the run (lesson mistake 21) (added 2026-11, deepening)

**Cause.** `check4.py` ends with `sys.exit(-1)` when the file does not say "good". A negative exit code becomes 255, and `git bisect run` only accepts 0 (good), 1 to 127 except 125 (bad), and 125 (skip). Anything else, including 128 and above and 255, aborts the whole bisect. So the run stops the first time it meets a bad commit, with an error about the exit code and no first bad commit. The session is left open, which is why the repository is in the middle of a bisect.

**Fix.**

```sh
cd case4
git bisect reset
printf 'import sys\ntext = open("state.txt").read()\nsys.exit(0 if "good" in text else 1)\n' > ../check4.py
git bisect start HEAD HEAD~3 --
git bisect run python ../check4.py
git bisect reset
```

Expected: Git names `state: fail 3` as the first bad commit. After the last `reset`, you are back on `main`.

**What cannot be recovered?** Nothing is lost. Bisect only checks out commits.

**Correct sequence:** write the script so that good exits 0 and bad exits 1; use 125 only for "cannot test this commit"; try it by hand on a known good and a known bad commit first; always end with `git bisect reset`.

**Check.** The first bad commit is named, and `git status` shows you on `main` again.

### Case 5: commit made on a detached HEAD (lesson mistake 20) (added 2026-11, deepening)

**Cause.** `git switch --detach HEAD~1` puts `HEAD` on a commit instead of a branch. The hotfix commit was made there, so only `HEAD` referred to it. When the script ran `git switch main`, nothing referred to it any more. It is not on any branch, `hotfix.txt` is not in `main`, and garbage collection will eventually delete it.

**Fix.**

```sh
cd case5
git reflog -2 HEAD
git switch -c hotfix <hash-of-the-Hotfix-commit>
git log --oneline
ls
```

`git reflog -2 HEAD` shows the move back to `main` on top and `commit: Hotfix on old version` below it. `git switch -c hotfix <hash>` gives the commit a name. Now `hotfix` holds `v1` plus the hotfix, and `hotfix.txt` is in the folder.

**What cannot be recovered?** Nothing yet: the commit is still in the reflog. After garbage collection removes it, nothing can bring it back, so do it now.

**Correct sequence:** `git switch --detach HEAD~1` is for looking and discardable experiments. To commit, first run `git switch -c <name>` (or `git switch -c hotfix HEAD~1` in one step), then commit.

**Check.** `git branch` lists `hotfix`, and `git log --oneline hotfix` shows the hotfix commit on top of `v1`.

### Pattern across the five

Each failure comes from assuming Git checked something it does not: that `commit` takes everything, that `add` means "I fixed it", that `--hard` only touches commits, that any non-zero exit means "bad" to bisect, that a commit on a detached `HEAD` belongs to a branch. Read `git status` before every commit and before every reset, and read the exit-code rules before you trust a script.
