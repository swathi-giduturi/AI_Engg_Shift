# Cheat sheet 13.1: Git and pull requests

**What it is:** Git records project history in commits and branches on your machine; a pull request (a GitHub feature, not Git) proposes a branch for review before it joins `main`. Maturity: **Established**. Code in the lesson is "not run by the content team" until you run it in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Repository (repo) | Project folder whose history Git records, kept in a hidden `.git` directory |
| Commit | Snapshot of the project at a moment in time |
| Stage / index | Choosing changes for the next commit with `git add`; the index (staging area) holds them |
| Working tree | Your files as you edit them |
| `HEAD` | Where you are now: latest commit on your branch (content team's reading) |
| `HEAD~N` | The commit N steps back from `HEAD` (content team's reading) |
| Branch | A line of development; change things without touching production code |
| Fast-forward | Merge where your branch has no new commits; `HEAD` just moves, no merge commit (`--no-ff` turns it off) |
| Conflict | Both branches changed the same area; Git cannot pick a side, a person decides |
| Remote / `origin` | Copy of the repo elsewhere (e.g. GitHub); `origin` is the usual name |
| Pull request (PR) | Proposal to merge one branch into another, with discussion; needs GitHub |
| Base / compare (head) | Base = branch changes merge into (usually `main`). Compare = your topic branch (`head` on the CLI). Must differ |
| Draft PR | PR opened before the work is ready |
| Reflog | Local, temporary record of where branch tips and `HEAD` were |
| Fork | Your own GitHub copy of a repo, used when you lack write permission |

## 2. How it works

```text
working tree --git add--> index --git commit--> local commits --git push--> remote --gh pr create--> PR (base <- compare)
Undo (dotted in lesson): restore --staged (index), reset (commits), revert = one more commit
```

1. `git init -b main` makes `.git` and an empty `main`.
2. `git add` stages, `git commit` records.
3. `git switch -c <branch>`; commit there, `main` stays untouched.
4. `git push` (NEEDS YOUR APPROVAL), then open a PR with base `main`, compare = your branch (NEEDS YOUR APPROVAL).
5. Merge: fast-forward if `main` has not moved; clean combine if changes do not overlap; conflict if they do.
6. Conflict: markers written into the file, merge stops. `git status` says "both modified". Edit, delete all three markers, `git add .`, `git commit`.

Conflict markers:

```text
<<<<<<< HEAD        <- start; first block = your side if you ran git merge on your branch (content team's reading, confirm in lab)
open an issue
=======             <- split
ask your question in IRC.
>>>>>>> branch-a    <- end; other branch
```

## 3. Syntax and commands

Setup and branch:

```sh
git init -b main                              # or: git config --global init.defaultBranch main (-b wins)
git config user.name "Your Name"              # no --global: stored in this repo's .git/config
git config user.email "you@example.com"
git switch -c branch-a                        # create + switch
git switch -                                  # back to previous branch
```

Save, merge, resolve:

```sh
git add .
git commit -m "Add README"
git merge branch-a
git status
git merge --abort                             # give up; commit first so there is a clean state
git merge --continue                          # alternative to commit after git add
```

Undo ladder:

```sh
git restore <path>                            # unstaged edit: discard (from index)
git restore --staged <path>                   # staged: unstage, keep edit
git reset [--soft|--mixed|--hard] <commit>    # local commit only; --mixed is default; e.g. --soft HEAD~5
git revert --no-edit HEAD                     # pushed/shared: new commit, history kept
git reflog                                    # find lost hash
git branch recovered <hash>
```

Remote and PR:

```sh
git init --bare                               # in a second folder: local-only "remote", no account
git remote add origin <path-to-bare-folder>   # confirm a local path works as URL in the lab
git push --set-upstream origin HEAD
gh auth login                                 # --with-token reads token from stdin; GH_TOKEN env var
gh pr create --base main --head clarify-questions --title "..." --body "Why: ..."
```

Other `gh pr create` flags: `--draft`, `--reviewer`, `--assignee @me`, `--label`, `--milestone`, `--project`.
`.gitignore` lines: `.venv/` and `.env`. Inspect: `git log --oneline`, `git -C <dir> <command>` (runs a command as if started in `<dir>`).

`git reset` modes:

| Mode | Working tree | Index |
|---|---|---|
| `--soft` | Unchanged | Unchanged |
| `--mixed` (default) | Unchanged | Reset |
| `--hard` | Overwritten (may overwrite untracked files) | Reset |

### 3b. Added 2026-11 (deepening)

Sync and upstream:

```sh
git fetch --all --prune                       # updates origin/* only; working dir untouched
git log HEAD..origin/main                     # what you lack
git pull --ff-only | --rebase | --no-rebase   # plain pull acts as --ff-only per the git-pull page (fact 48); still pass a flag or set pull.rebase
git branch -u origin/x                        # set upstream (--set-upstream-to); git push -u does it on push
git branch -vv                                # ahead/behind, only since last fetch
git push origin --delete x                    # delete remote branch
```

`push.default`: `simple` (default since 2.0), `current`, `upstream`, `nothing`, `matching` (old), `tracking` (deprecated = `upstream`).

Rebase, force, stash:

```sh
git rebase main                               # replays commits as NEW SHAs; --continue | --skip | --abort | --quit
git rebase --onto master next topic
git rebase -i HEAD~5                          # pick reword edit squash fixup drop; --autosquash, --exec "cmd", --update-refs
git commit --fixup=<commit>
git push --force-with-lease=main:<sha> origin main   # fails if remote ref differs; bare form = experimental; --force-if-includes
git stash push -u -m "msg"                    # -u untracked, -a +ignored; list | show | pop | apply | drop | clear | branch <b>
```

Cherry-pick, tags, bisect:

```sh
git cherry-pick -x <commit>                   # clean tree; -n no-commit; -m 1 for merges; ..master range
git tag -a v1.2.0 -m "msg"                    # annotated for releases; lightweight = private labels; push with git push --tags
git bisect start HEAD <good> --; git bisect run <cmd>; git bisect reset
```

`bisect run` exit codes: 0 good; 1-127 except 125 bad; 125 skip; anything else (128+, 255) aborts.

PR merge: `gh pr merge [-m|-s|-r] [--auto] [-d] [--admin] [--match-head-commit <SHA>]`.

| Merge method | Result |
|---|---|
| Merge commit | All commits kept plus a merge commit (`--no-ff`) |
| Squash and merge | One commit; intermediate commits lost |
| Rebase and merge | Linear; new SHAs and committer info; empty commits dropped |

Internals: objects are blob (content), tree (directory), commit (tree + parents + message) under `.git/objects/xx/yyyy...`; `git cat-file -t|-p <sha>`. Branch = file in `.git/refs/heads/`. `HEAD` = `ref: refs/heads/<name>`; detached = a SHA. Keep detached work: `git switch -c <name>`; find lost: `git reflog -2 HEAD`.

Review and policy: Review types Comment / Approve / Request changes (informational unless a rule requires reviews); authors cannot approve own PR. CODEOWNERS in `.github/`, root or `docs/`; last match wins; 3 MB limit; no `!`, `[ ]`, `\#`; not requested on drafts. SemVer: MAJOR incompatible, MINOR feature, PATCH fix. Conventional Commits: `feat:` MINOR, `fix:` PATCH, `!` or `BREAKING CHANGE:` MAJOR.

Leaked secret: rotate first. Cleanup: `git-filter-repo --sensitive-data-removal --invert-paths --path <file>` (2.47+), then `git push --force --mirror origin`; collaborators rebase, not merge. Forks, clones and caches may keep the data. Push protection blocks at push time; bypass needs a reason.

## 4. Decision rules

- Use `git restore <path>` when the edit is unstaged and you want it gone; not when you need it back (this discards your edit, so be sure).
- Use `git restore --staged <path>` to unstage but keep the edit.
- Use `git reset` when the commit exists only on your machine; not when it is pushed or shared.
- Use `git revert <commit>` when the commit is pushed or shared; not on a dirty working tree.
- Use `git branch backup` before any `--hard`; never `--hard` on a shared branch.
- Use `git reset --soft HEAD~5` then `git commit` to combine the last 5 unshared commits into one.
- Use `--no-ff` when you want a visible merge commit; not when you want straight history.
- Use `merge.conflictStyle` `diff3`/`zdiff3` to see the original text (adds a `|||||||` section).
- Use the web or `gh pr create` for PRs: web needs no install, CLI can be scripted (later topics rely on it).
- Use a bare folder as remote when you have no GitHub account (content team's advice); the PR itself still needs GitHub.
- Use a PR for real changes; not needed for throwaway practice.
- Use fork when you lack write permission to the head branch.
- (added 2026-11) Fetch and inspect before integrating; set `pull.rebase` explicitly.
- Rebase only commits nobody else has built on; push with `--force-with-lease`, never bare `--force`.
- Squash for short PRs, merge commit when each commit matters, rebase-and-merge for linear history; pick one per repo (team advice).
- Use annotated tags for releases; never move a published tag, use a new name.
- Use `git stash -u` for untracked files; avoid `stash clear`.
- Secret leaked: rotate first, purge history second.

## 5. Common mistakes

- Commit but change missing -> two steps: `git add`, then `git commit`.
- Markers committed -> edit, delete all three markers, then `git add` and `git commit`. Git does not check your resolution.
- Markers read backwards -> `HEAD` block first, other branch second.
- Merged with unsaved work, cannot abort cleanly -> commit before `git merge`.
- `reset --hard` lost work -> `git reflog`, `git branch recovered <hash>`; uncommitted edits are not in it.
- `reset` on shared commits -> use `git revert`.
- `revert` fails on a merge commit -> add `-m parent-number` (from 1).
- `revert` refuses to start -> clean working tree first.
- `git switch` refuses -> it protects local changes; commit first (`--discard-changes` throws edits away).
- New repo has `master` -> `git init -b main`.
- No PR button / `gh pr create` fails -> two different branches, branch pushed, write access.
- "deleted by us" conflict -> `git add README.md` to keep, or `git rm README.md`, then commit.
- `.venv`, `.env` or a secret committed -> add to `.gitignore` before first commit; treat a pushed secret as leaked (topic 1.6).

- (added 2026-11) Push rejected (non-fast-forward) -> fetch, merge or rebase, push; not `--force`.
- Detached HEAD commits vanish -> `git switch -c <name>` before committing, or `git reflog` after.
- Stash skipped a file -> add `-u`. Conflicted `pop` keeps the entry -> `git stash drop` after resolving.
- Bisect aborts -> script must exit 0, 1 or 125, not 128+.
- Leaked key deleted in a new commit -> still in history; rotate, then `git-filter-repo`.
- CODEOWNERS ignored -> wrong location, unsupported syntax, no write access, or draft PR.

## 6. Numbers and limits

- Reflog expiry: `gc.reflogExpire` 90 days; `gc.reflogExpireUnreachable` 30 days, so commits left by a reset are pruned sooner (git-reflog).
- Reflog is local only (git-reflog).
- `git revert` needs a clean working tree; merge commits need `-m parent-number`, counting from 1 (git-revert).
- Git 2.56.1 shown as latest on install pages, checked 2026-11-26 (not tested). Default branch `master` becomes `main` in Git 3.0 (git-init).
- PR needs write access to "the head or the source branch"; org repos need membership (creating-a-pr).
- Topic needs no API key and no model cost.
- (added 2026-11) Reflog expiry above; stash `clear` entries may be unrecoverable; CODEOWNERS 3 MB; `filter-repo` 2.47+ for `--sensitive-data-removal`.
- Not verified: what an unset `pull.rebase` does on older Git versions, literal "[rejected]" text, merge queue, required-checks pages, whether plain `git push` sends tags.

## 7. Interview one-liners

1. **How does a change reach `main`?** Topic branch, add, commit, push, PR with base `main`, review, merge; small PR with a why.
2. **Conflict: what and why?** Both sides changed the same area, Git cannot pick; edit, remove all three markers, `git add`, `git commit` (or `git merge --abort`).
3. **Undo a bad commit?** Depends how far it travelled: `restore`, `restore --staged`, `reset` (local), `revert` (shared).
4. **Lost work to `reset --hard`?** Commits via `git reflog` and `git branch recovered <hash>`; uncommitted edits are gone; reflog is local and expires; make a backup branch first.
5. **Why do pipelines and agents build on PRs?** The PR is the review and approval gate; automation uses `gh auth login --with-token` or `GH_TOKEN`; never commit tokens; nothing pushed without human approval.

## 8. Explain it back

1. Name each place a change passes through before it appears in a PR, the command between each, and which commands send something off your machine.
2. After `git merge branch-a` reports a conflict: why Git stopped, what the file contains, what the three markers mean, every step to record the merge, and how to give up.
3. Which command for each case (edited not staged, staged, committed locally, committed and pushed), and why `git reset --hard` is risky and what to do before it.

## 9. Links

- Creating a pull request: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request
- Resolving a merge conflict using the command line: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line
- git-reset (also /git-revert, /git-restore): https://git-scm.com/docs/git-reset
- git-rebase: https://git-scm.com/docs/git-rebase ; git-push: https://git-scm.com/docs/git-push
- About PR merges: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges
- Removing sensitive data: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
