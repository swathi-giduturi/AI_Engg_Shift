# Rubric 13.1: grade your own exercise

Score yourself honestly. Tick each item only if you can prove it with a command output.

## Must-have (all required to pass)

- [ ] Repository created with `main` as the first branch.
- [ ] `.gitignore` lists `.venv` and `.env`, and `git status` never showed them as untracked after it was added.
- [ ] `python check_prices.py` prints `OK` on the final `main`.
- [ ] `add-discount` and `add-tax` both started from the same first commit.
- [ ] A real conflict occurred and was resolved by hand. No `<<<<<<<`, `=======` or `>>>>>>>` line remains in any file.
- [ ] The combined case `total(items, discount=0.1, tax=0.2)` gives `27.0` for the sample items, and the check covers neither, discount only, tax only and both.
- [ ] `main` and at least one topic branch pushed to the bare remote.
- [ ] Bad change A undone with two `restore` commands; tree clean.
- [ ] Bad change B removed from `main` with `reset`, after a backup branch existed; the backup branch still has the commit.
- [ ] Bad change C undone with `git revert`, and both the hack and the revert are visible in the remote's `main` log.
- [ ] No secret, `.venv` or `.env` content in any commit.
- [ ] A pull request opened on a throwaway private GitHub repository, base `main`, compare a topic branch, with title and description, after you approved the push (NEEDS YOUR APPROVAL). If you have no account, this item is not met: the outcome is only partly met, so record the gap and do not mark the topic complete.

## Must-have for Exercise Part 2, the release drill (added 2026-11, deepening)

All required to pass Part 2. Tick only with a command output.

- [ ] `bisect_check.py` lives outside the repo and exits `0`, `1` or `125` as specified. The six hand-run codes, c1 to c6, are `0 125 0 1 1 1`.
- [ ] The script catches the import failure and exits 125 itself. It does not rely on an uncaught exception, and never exits with 128 or more or with `-1`.
- [ ] `git bisect run` named `c4: simplify apply`, and `git bisect reset` was run afterwards.
- [ ] `fix-discount` was rebased onto the moved `main`, a plain push was refused, and the push that worked used `--force-with-lease=fix-discount:<sha>`. No bare `--force` anywhere in your shell history for this exercise.
- [ ] `release-1.0` was made from the tag `v1.0.0`, the fix arrived by `cherry-pick -x`, and the log shows `(cherry picked from commit ...)`.
- [ ] `v1.0.1` is an annotated tag (`git cat-file -t v1.0.1` prints `tag`) and both tags are on the remote.
- [ ] The stash used `-u`, was popped, `notes.tmp` came back, and `git stash list` is empty. `notes.tmp` is in no commit.
- [ ] `notes.md` has answers (a) to (d), with the SemVer bump, a squash trade-off, the CODEOWNERS owners including the un-owned `docs/`, and the five secret steps starting with revoke or rotate.
- [ ] No key-like value, `.env`, `.venv` or `__pycache__` in any commit.

## Quality items

- [ ] Commit messages say what changed, one purpose per commit.
- [ ] You ran the check before `git add` during conflict resolution, not after.
- [ ] You read `git status` before each commit.
- [ ] You can explain, without notes, why B used `reset` and C used `revert`.
- [ ] Float comparisons in the check use rounding.
- [ ] You can name the three places work lives (working tree, index, commits) and say which each undo command changes.
- [ ] You wrote down what `git merge --abort` would have done, even if you did not need it.
- [ ] (Part 2) You tried the bisect script by hand on a known good and a known bad commit before trusting it.
- [ ] (Lab Part D) You looked at `git log HEAD..origin/<branch>` before integrating, instead of a blind pull.
- [ ] (Part 2) You can explain, without notes, what bare `--force-with-lease` compares against and why a background fetch weakens it; why the explicit SHA must be one you actually looked at.
- [ ] (Part 2) You can say which SemVer part a fix, a new feature and a removed parameter bump.
- [ ] (Part 2) You can explain why history rewrite is cleanup and not remediation for a leaked key.
- [ ] (Lab Part D) You set `pull.rebase` (or passed a flag) instead of relying on a default.

## Gaps to look for

### Architecture

- Both features branched from each other, or from different commits, so there was no real conflict. The exercise needs both from the same starting point.
- Work committed straight to `main` instead of on topic branches.
- Remote set up after bad commits already existed, so "pushed" and "local only" were not truly different situations.
- Used `git reset` on the pushed commit (C), which rewrites history others may hold.
- Resolved the conflict by keeping one side, so one feature silently vanished.
- (Part 2, added 2026-11, deepening) The release branch was cut from `main` instead of the tag, so it carried unrelated later commits.
- (Part 2) The fix was committed on `main` only, with no backport to the release, or was re-typed by hand instead of cherry-picked (no record of its origin).
- (Part 2) Squash-merge chosen with no mention of what is lost, or a long-running branch squashed without noting the later conflict risk.
- (Part 2) The CODEOWNERS answer ignored that the last matching line wins, or put `*` last.
- (Part 2) Rebased a branch that someone else had based work on.

### Code

- `check_prices.py` asserts only the happy path, or compares floats without rounding.
- Resolution applies discount and tax in an inconsistent order, or ignores one parameter.
- `total` mutates `items` or assumes a non-empty list without noting it.
- Check not re-run after the merge, so a wrong resolution was committed.
- Committing before staging everything (the file you meant to change is left out).
- (Part 2) The bisect script lets an import error crash the interpreter (an uncaught exception exits 1 per resources.md fact 97, docs.python.org interp-lifecycle, which `bisect run` reads as bad, so the broken commit is labelled bad; optionally confirm with `python -c "import no_such_module"; echo $?`), uses `sys.exit(-1)` (255, aborts the run), or imports from the wrong folder because the script's folder, not the current folder, is on `sys.path` (UNVERIFIED in resources.md: check docs.python.org/3/library/sys.html#sys.path).
- (Part 2) The script is inside the repo, so checkouts change or delete it mid-bisect, or Python writes `__pycache__` that gets committed.
- (Part 2) Float result compared with `==` instead of a tolerance.
- (Part 2) `git bisect reset` forgotten, leaving the repo mid-session.

### Security

- A real key or token placed in `.env` or anywhere in the repository. Only fake values belong.
- `.gitignore` added after the first commit, so ignored files are already in history.
- `git add .` without reading `git status` first.
- Pushing to GitHub or any remote without deciding to. The local bare folder is the safe route for requirements 1 to 9; the GitHub push for the pull request needs your approval and a private throwaway repository.
- Using `git reset --hard` without a backup.
- (Part 2, added 2026-11, deepening) Bare `git push --force`, which "can cause the remote repository to lose commits"; or bare `--force-with-lease` after a fetch you did not read.
- (Part 2) Treating "delete the key in a new commit" as the fix for a leaked secret; rotating last instead of first; telling collaborators to merge, not rebase, after a history rewrite.
- (Part 2) A real team or user name in `CODEOWNERS`, or a real key anywhere (only the fake value belongs).
- (Part 2) Relying on `git stash` without `-u` and losing track of an untracked file; running `git stash clear` or dropping an entry before resolving a conflicted pop.
- (Part 2) Moving or re-pushing a published tag instead of using a new name.
- (Part 2) Pushing anywhere other than the local bare folder, or with no approval.

### Performance

Performance means time and effort here, as there is no heavy computation.

- Doing the conflict resolution by guesswork rather than reading the markers, then repeating the merge.
- Not using `git merge --abort` to retry cleanly after a failed attempt.
- Many tiny, unhelpful commits that make the log hard to read; or one huge commit that hides the step-by-step record.
- Hunting for a lost commit by hand rather than using `git reflog`.
- (Part 2, added 2026-11, deepening) Finding the bad commit by checking out commits one by one instead of `git bisect run`; or bisecting without proving the script first, so a wrong script wastes the whole run.
- (Part 2) Running the bisect from a range that is far larger than needed (use the last known good tag).
- (Part 2) Re-resolving the same rebase conflict repeatedly instead of `git rebase --abort` and a fresh look.
