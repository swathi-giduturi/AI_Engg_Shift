# Quiz 13.1: Git and pull requests

Ten questions, easy to hard (plus seven harder ones, 11 to 17, added 2026-11, deepening). Answer on paper first, then check the answers at the end.

**1.** What are the two steps to save a change, and which command does each?

**2.** What does `git init -b main` do that plain `git init` might not?

**3.** In a conflicted file, whose text sits between `<<<<<<< HEAD` and `=======`?

**4.** You edited `app.py` but have not run `git add`. Which command throws the edit away? Is that reversible?

**5.** What is the difference between the base branch and the compare branch of a pull request?

**6.** `main` has no new commits since you made `feature`. You run `git merge feature` on `main`. What kind of merge happens, and is a new commit made?

**7.** You staged a file by mistake and want it unstaged but want to keep your edit. Which command?

**8.** A commit has already been pushed and teammates have it. Name the right undo command, and say why `git reset` is the wrong choice.

**9.** You ran `git reset --hard HEAD~1` and lost a commit. Where can you look for it, what do you do next, and what will not be there?

**10.** A conflicted merge is half done and you want to stop. What do you run, and why does the lesson advise committing or stashing before you start the merge? Also: does a file with markers still in it block `git commit`?

### Questions 11 to 17 (added 2026-11, deepening)

Harder, on the deepening material. Questions 1 to 10 are the originals.

**11.** `git push` is rejected. Explain why in one sentence. Then name three ways forward, say which one needs `--force-with-lease`, and say what that flag checks.

**12.** A PR has three commits: "wip", "fix", "address review". What lands on `main` under merge commit, squash and merge, and rebase and merge? Which loses the intermediate commits, and which always creates new SHAs?

**13.** You run `git bisect run python check.py`. The script exits 0 on good commits, 1 on bad ones, and 125 on a commit that does not import. A teammate rewrites it so that a bad commit does `sys.exit(-1)`. What happens, and why? What exit code would an uncaught Python exception give, and how would `bisect run` read it (resources.md fact 97)?

**14.** You run `git stash push -m "wip"` with one edited tracked file and one new untracked file. What is stashed? What do you add to include the other? Later `git stash pop` reports a conflict: is the entry still in `git stash list`, and what must you do?

**15.** `.github/CODEOWNERS` contains `* @example-org/maintainers`, then `discount.py @example-org/pricing`, then `docs/`. Who owns `discount.py`, `README.md` and `docs/guide.md`? Give two reasons a CODEOWNERS file might silently do nothing.

**16.** A key was pushed in a commit last week and the branch is shared. What is the first step, and why is deleting the file in a new commit not enough? After a history rewrite, why must collaborators rebase and not merge?

**17.** You ran `git switch --detach HEAD~1`, committed, then ran `git switch main`. The commit is not on any branch. Where do you find it, and what do you run to keep it? Why does it vanish if you do nothing?

---

## Answers

**1.** `git add` stages the changes (chooses what goes into the next commit). `git commit` records the staged changes as a commit.

**2.** It creates the first branch named `main` regardless of Git's default, which is still `master` until Git 3.0. (`git config --global init.defaultBranch main` does the same for all new repositories; `-b` wins if both are set.)

**3.** Your current branch's text (the branch you ran `git merge` from). Caveat: the GitHub page says "HEAD or base branch"; reading that as your current branch is the content team's reading, confirmed in lab Step 7. The text between `=======` and `>>>>>>> branch-a` is the other branch's.

**4.** `git restore app.py`. It overwrites the working-tree file from the index. Not reversible: the edit was never saved in any commit.

**5.** The base is the branch the changes will be merged into (usually `main`). The compare branch (called head on the command line) holds your changes. They must be two different branches.

**6.** A fast-forward. Git only moves `HEAD` forward, and no merge commit is made (unless `--no-ff`).

**7.** `git restore --staged <path>`. It restores the index from `HEAD` only; the file keeps your edit.

**8.** `git revert <commit>`. It records a new commit that undoes the change and keeps history, so teammates just receive one more commit. `git reset` moves back to an earlier commit and would remove history others already hold.

**9.** `git reflog`. Find the hash of the lost commit, then `git branch recovered <hash>`. Uncommitted edits that `--hard` overwrote will not be there, because they were never in a commit. Reflog entries also expire (90 days; 30 for unreachable commits) and are local only. Making `git branch backup` first avoids needing this.

**10.** `git merge --abort`, which tries to reconstruct the pre-merge state. Committing or stashing first means the abort has a clean state to go back to, with no uncommitted edits mixed in. A file with markers does not block `git commit`: Git does not check your resolution, which is why you must read the file before `git add`. (Once you have staged it, Git accepts it.)

**11.** The remote branch has a commit you do not have, so your push would discard it: "only fast-forward updates are allowed, which means the destination must be an ancestor of the source commit". Ways forward: (1) `git fetch`, inspect, then `git merge`; (2) `git fetch`, then `git rebase`, which replays your commits as new ones; (3) force push. Merging and rebasing onto the fetched tip make the next plain push a fast-forward, so neither needs force. The force option applies when you have rewritten commits that were already pushed (for example after a rebase of a pushed branch). `--force-with-lease` overrides the refusal only if the remote ref is still the value you expected, and fails otherwise. Bare `--force` turns every check off and "can cause the remote repository to lose commits".

**12.** Merge commit: all three commits plus a merge commit (`--no-ff`). Squash and merge: one commit; the intermediate commits are not preserved on the base branch. Rebase and merge: all three commits, replayed onto the base with no merge commit, so history is linear. Squash loses the intermediate commits. Rebase and merge always updates the committer information and creates new SHAs (and drops commits that were empty to begin with).

**13.** The run aborts. `bisect run` accepts 0 (good), 1 to 127 except 125 (bad), and 125 (skip); any other code aborts the bisect, including 128 and above and `exit(-1)`, which gives 255. So the first bad commit it meets stops the run with no result, and you must `git bisect reset`. An uncaught exception exits 1 (resources.md fact 97, docs.python.org interp-lifecycle), which `bisect run` reads as bad, wrongly labelling a commit that merely fails to import. You can confirm it with `python -c "import no_such_module"; echo $?` (optional). So catching the error and exiting 125 is the safe design.

**14.** The edit to the tracked file is stashed, and the working directory returns to match `HEAD`. The untracked file is not stashed and stays in the folder. Add `-u` (`--include-untracked`) to include it, or `-a` to include ignored files as well. After a conflicted `pop`, the entry is **not** removed from `git stash list`. Resolve the conflict by hand, `git add` the file, then run `git stash drop` yourself.

**15.** `discount.py` is `@example-org/pricing`, because the last matching pattern takes the most precedence. `README.md` is `@example-org/maintainers`, from `*`. `docs/guide.md` has no owner: the last line is a pattern with no owner, which un-owns the path. Reasons it might do nothing (any two): the file is not in `.github/`, the root or `docs/` on the PR's base branch; an owner does not exist or lacks `write` access; a line uses unsupported syntax (`!`, `[ ]` ranges, `\#`) and is skipped; the file is over 3 MB and is not loaded; path case does not match; the PR is a draft (owners are not requested on drafts); "Require review from Code Owners" is not turned on, so it does not block.

**16.** Revoke or rotate the key first: that may solve the problem without any rewrite, and the key must be assumed seen. A new commit that deletes the file leaves the key in every older commit, and clones, forks, cached views and PRs that reference old commits may keep it. History rewrite (`git-filter-repo`, then a force push) is cleanup, not remediation. After a rewrite, all affected hashes change, and an old clone followed by a `git pull` and a `git push` can put the data back: "One merge commit could reintroduce some or all of the tainted history", so collaborators must rebase.

**17.** `git reflog -2 HEAD` (or `git log -g -2 HEAD`) lists the commit. Keep it with `git switch -c <name> <hash>` (or `git branch <name> <hash>`). On a detached `HEAD` the new commit is referenced only by `HEAD`; once you switch away nothing refers to it, and routine garbage collection will eventually delete it. Prevention: run `git switch -c <name>` before you commit.
