# Interview questions 13.1: Git and pull requests

Five questions, plus four senior-level questions (6 to 9, added 2026-11, deepening). Try answering aloud first, then compare with the notes.

---

## 1. Walk me through how a change gets from your editor into `main` on a team.

**A strong answer contains:**
- Work on a topic branch, not on `main`, so production code is untouched until the change is accepted.
- The three places: working tree, index (`git add`), commits (`git commit`).
- Push the branch (needs `origin` and approval where required), open a pull request with `main` as base and your branch as compare.
- Review happens in the pull request: reviewers, labels, draft for unfinished work.
- A small pull request with one purpose and a description that says why.
- The merge, with conflicts resolved if `main` moved.

**Common weak answer:** "I commit and push to main." Or listing commands with no reason, with no mention of review or why branches exist.

---

## 2. You merge a branch and Git reports a conflict. What happened and what do you do?

**A strong answer contains:**
- Both branches changed the same area; Git cannot pick a side, so it stops. Non-overlapping changes merge cleanly.
- It is not an error, it is a question only a person can answer.
- Markers: `<<<<<<< HEAD` (your branch when you run `git merge` on it: content team's reading; the page says "HEAD or base branch"), `=======`, `>>>>>>> other-branch`.
- `git status` shows "both modified"; edit, keep one, the other or new text, delete all three markers, run the code or tests, then `git add` and `git commit` (or `git merge --continue`).
- Escape hatch: `git merge --abort`, and why you commit or stash first.
- Git does not validate the resolution, so tests matter.

**Common weak answer:** "I pick my version." Or "I run `git add .` and commit" without editing, which commits the markers.

---

## 3. A bad commit is in the repository. How do you undo it?

**A strong answer contains:**
- It depends on how far the change travelled: unstaged (`git restore`), staged (`git restore --staged`), committed locally (`git reset`), pushed or shared (`git revert`).
- Why revert for shared work: it adds a commit and keeps history, while reset rewrites history others already have.
- Reset modes: `--soft`, `--mixed`, `--hard`, and that `--hard` overwrites files.
- Reverting a merge commit needs `-m parent-number`; revert needs a clean working tree.

**Common weak answer:** "Use `git reset --hard`" for everything, with no mention of shared branches or the risk.

---

## 4. You ran `git reset --hard` and lost work. Can you get it back?

**A strong answer contains:**
- Distinguish committed work from uncommitted edits. Uncommitted edits overwritten by `--hard` are not in the reflog.
- For commits: `git reflog`, find the hash, `git branch recovered <hash>`.
- The reflog is local and expires (90 days, 30 for unreachable commits).
- Prevention: make `git branch backup` before using `--hard`, and avoid it on shared branches.

**Common weak answer:** "No, it's gone", or "the reflog saves everything" with no mention of uncommitted work or expiry.

---

## 5. Why do pipelines and agents (later in this module) build on pull requests?

**A strong answer contains:**
- A pull request is the review and approval gate. In later topics, a pipeline runs tests on each change and an agent can open a pull request that a person approves.
- A pull request is a GitHub feature, not Git itself; it needs two different branches and write access to the head branch (fork otherwise).
- Automation has no browser: `gh auth login --with-token` or the `GH_TOKEN` variable; tokens must not be committed, and `.env` and `.venv` are ignored.
- Nothing is pushed or opened without human approval.

**Common weak answer:** "Pull requests are just how you merge code", with no mention of review as a control point, or of secrets and tokens.

---

## Senior-level questions (added 2026-11, deepening)

## 6. You join a team of ten that ships an agent service. Design its branching, review and merge policy, and defend the trade-offs.

**A strong answer contains:**
- A named workflow with its reasons: GitHub flow (a branch per set of unrelated changes, PR, review, merge, delete the branch) or trunk-based development (one trunk, short-lived branches, feature flags). Says trunk-based is one advocacy position, not a tool fact; for a small team with CI, short-lived branches merged within a day or two fit both (judgement, labelled as such).
- One merge method per repo, stated in the README, with the trade-off: squash for short branches with noisy commits (loses intermediate commits; later PRs can conflict on long-running branches), merge commit when each commit matters, rebase and merge for linear history (always new SHAs).
- Small, focused PRs; the description says why, what changed and where to look; author reviews their own diff and confirms tests ran.
- CODEOWNERS (last matching pattern wins, owners need write access, not requested on drafts) plus "Require review from Code Owners" and branch protection or rulesets. Knows "Request changes" is only advice unless a ruleset or branch protection requires reviews, and that authors cannot approve their own PR.
- Honest about gaps: a PR can show `merged` if its commits reach the base some other way, so the label is not proof of review; `gh pr merge --admin` skips unmet requirements, so it is an exception. Says the merge queue and required-checks details were not in the sources studied, so they would be checked in the docs.
- Treats prompt or model-version changes as release-worthy (judgement), with annotated tags and SemVer.

**Common weak answer:** "Everyone commits to `main` and we use PRs for big stuff", or naming GitFlow and trunk-based with no reason, no merge-method trade-off, and no mention of enforcement (review is advice until a rule requires it).

---

## 7. A teammate force-pushed over your branch, and last week you rebased a shared branch. What went wrong, and what are the safe rules?

**A strong answer contains:**
- Rebase replays commits as new ones with new SHAs; after rebasing a pushed branch a plain push is refused (not a fast-forward). `--force` "disables that check, the other safety checks ... and the checks in `--force-with-lease`" and can lose commits.
- `--force-with-lease` overrides only if the remote ref is the expected value. Bare form compares against the remote-tracking branch; the explicit `--force-with-lease=<ref>:<sha>` form names the value. Reads the page's own warning that non-explicit forms are "still experimental".
- The subtle gap (labelled as a reading, not stated by the page): a background `git fetch` moves the remote-tracking ref, so the bare form can pass without anyone having read the new commits. The explicit SHA (one you actually looked at) and `--force-if-includes` close it.
- The golden rule: do not rewrite a branch that others have based work on; downstream users are "forced to manually fix their history". Recovery: `git rebase --onto <new-base> <old-tip>` with the old tip from the reflog (`subsystem@{1}` on the page).
- Prefers `git fetch`, then `git log HEAD..origin/<branch>`, then merge or rebase, over a blind `git pull`; sets `pull.rebase` explicitly because default pull behaviour has differed across Git versions and machines (the current page says a plain `git pull` with no flag or config acts as `--ff-only`, and `--rebase` alone means `--rebase=true`). A lost remote commit may still exist in a teammate's clone or reflog.

**Common weak answer:** "Always rebase, always `git push -f`", or "never rebase" with no reasoning, or saying `--force-with-lease` is completely safe.

---

## 8. A production API key was committed and pushed to a shared repo. Walk me through the first hour.

**A strong answer contains:**
- First: revoke or rotate the secret. That may solve it without any rewrite, and it comes first because the key must be assumed seen.
- A new commit that deletes the file leaves the key in older commits. History rewrite with `git-filter-repo` (2.47 or later for `--sensitive-data-removal`; `--invert-paths --path <file>` or `--replace-text`) then `git push --force --mirror origin`, after merging or closing open PRs, with a backup.
- Why it is only cleanup: clones, forks, cached views via SHA-1 and PRs referencing old commits can keep the data; pushes to `refs/pull/` fail because they are read-only, so GitHub Support is needed to dereference PRs, run garbage collection and clear cached views.
- Collaborators: rebase, never merge ("one merge commit could reintroduce ... the tainted history"); do not push from old clones; hashes change and signatures are removed.
- Prevention: push protection (blocks pushes with secrets at push time; repository-level is off by default; bypass needs write access and a stated reason), secrets in environment variables, `.gitignore` for `.env`. Says which parts of the page it did not verify (install route for the tool, scanner tools).
- Gets approval before any force push.

**Common weak answer:** "Delete the file and push", or "run filter-repo and we are safe", with no rotation, no mention of forks and clones, and no prevention step.

---

## 9. Production regressed after a release. How do you find the cause, fix it, and ship the fix to the supported release?

**A strong answer contains:**
- `git bisect` is a binary search over history: `git bisect start <bad> <good> --`, then `git bisect run <script>`; ends by naming the first bad commit; always `git bisect reset`.
- The exit-code contract: 0 good; 1 to 127 except 125 bad; 125 means "cannot test, skip"; anything else (128 and above, 255 from `exit(-1)`) aborts. A script that crashes on an unrelated broken commit exits 1 and mislabels it bad, so it must catch that case and exit 125. Proves the script by hand on a known good and a known bad commit first, and keeps it outside the repo.
- The fix lands on the main line first, then goes to the release branch (cut from the release's tag) with `git cherry-pick -x`, which records the source commit; works cleanly only if the change applies; a conflict leaves `CHERRY_PICK_HEAD` and markers, resolved then `--continue`.
- Release: annotated tag (tags for releases), SemVer PATCH for a backward compatible bug fix, pushed explicitly (`git push --tags`; the pages read do not say plain push sends tags). Never move a published tag: use a new name.
- If the bad change was merged and cannot wait, `git revert` (with `-m 1` for a merge commit) keeps history and suits shared branches; mentions this links to rollback in 13.7.

**Common weak answer:** "Read the diffs until I find it", or "reset main to the old commit and force push", or a bisect script with no skip handling, or retagging the same version.
