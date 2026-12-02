# 13.1 Git and pull requests

**Outcome:** you can create a repository, work on a branch, open a pull request, resolve a conflict and undo a bad change.

**Maturity:** everything in this lesson is **Established**. Git, branches, pull requests and conflict resolution are long-standing core practice. One small moving part: Git's default branch name is still `master`, and will change to `main` in Git 3.0. ([git-init](https://git-scm.com/docs/git-init))

**Maturity of the deepening material (added 2026-11, deepening):** rebase, stash, cherry-pick, tags, bisect, PR merge methods and CODEOWNERS are **Established**. Two details are flagged by their own pages: the bare `--force-with-lease` forms are called "experimental" by the git-push page, and push protection's AI-detected secrets is described as public preview (**Emerging**). Trunk-based versus feature-branch is a team-practice choice, not a tool fact. ([git-push](https://git-scm.com/docs/git-push), [push protection](https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection))

**Cost and account note:** this topic calls no model and needs no API key. The pull request steps need a free GitHub account. A local-only route exists for everything except the pull request itself (section 5, Part 4).

**Approval rule:** pushing and opening a pull request send your work outside this workspace. Nothing is pushed, posted or published until you have approved it. Every command that leaves your machine is marked **NEEDS YOUR APPROVAL** in this lesson.

---

## 1. Why this matters

**In the job description**

- **R4** — "Integrate Claude Code into CI/CD pipelines for code review, test generation, refactoring, documentation, and migration tasks." This topic does not cover R4 on its own. It supports it. The later topics in this module are built on a repository and on pull requests: 13.2 builds a pipeline that runs the tests on every change, 13.4 has an agent review each change, and 13.5 has an agent open a pull request for a person to approve. You cannot build or debug any of those without the skills in this lesson.

**In real systems**

Code written by a team has to be saved, shared and reviewed. Git does the saving and sharing. Git is a **distributed version control system**: a tool that records the history of a project, where "every developer has a full copy of the project and project history". Because of that, Git does not need a constant connection to a central server. ([about-git](https://docs.github.com/en/get-started/using-git/about-git))

The review happens in a pull request. A pull request proposes a change and gives people a place to discuss it before it joins the main code. ([creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request))

---

## 2. Prerequisites

You need one earlier topic.

- **1.1 Python working environment.** You must be able to open a terminal, create a project folder, move into it and run commands there. You should also remember the `.venv` folder from 1.1, because this lesson tells you to keep it out of Git.

Nothing else is assumed. You do not need to have used Git before.

**Which shell to use.** Run every command in this lesson in a Unix-style shell: the Terminal on macOS or Linux, or Git Bash on Windows. The samples use `printf`, `ls`, `cat`, `>>` and similar commands that Windows `cmd` and PowerShell do not run the same way. (The brief did not verify that the Windows installer includes Git Bash, so check that after installing.)

You also need:

- **Git installed.** Check with `git --version`. Official install options by platform:
  - macOS: `brew install git`, or `sudo port install git`, or `xcode-select --install`. ([install/mac](https://git-scm.com/install/mac))
  - Windows: the standalone installer (recommended), or `winget install --id Git.Git -e --source winget`, or `choco install git`. The winget and Chocolatey packages are not maintained by the Git for Windows project and may lag. ([install/windows](https://git-scm.com/install/windows))
  - Debian/Ubuntu: `apt-get install git`. Fedora: `dnf install git`. The page shows them with a root prompt, so add `sudo` if you are not root. ([install/linux](https://git-scm.com/install/linux))
  - The install pages showed version 2.56.1 as the latest when checked on 2026-11-26. Any recent version should do the same for this lesson, but this was not tested.
- **Optional: the GitHub CLI (`gh`)**, a command-line program for GitHub. You need it only for the command-line pull request route. The web route works without it. The brief confirmed the Linux steps only (the install guide is at [install_linux.md](https://github.com/cli/cli/blob/trunk/docs/install_linux.md)). For macOS and Windows, follow the links in the [README](https://github.com/cli/cli#installation); the brief did not open them.
- **Optional: a free GitHub account**, for the pull request steps. ([creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 The repository

A **repository** (short: **repo**) is a project folder whose history Git records.

You make one with `git init`. It creates a hidden `.git` directory inside your folder, with subdirectories `objects`, `refs/heads` and `refs/tags`, plus template files. That `.git` directory is where the history lives. `git init` also creates an initial branch with no commits. ([git-init](https://git-scm.com/docs/git-init))

### 3.2 The commit, and the two steps to make one

A **commit** is a snapshot of the project at a moment in time. ([about-git](https://docs.github.com/en/get-started/using-git/about-git))

Saving takes two steps. ([about-git](https://docs.github.com/en/get-started/using-git/about-git))

1. `git add` **stages** the changes. Staging means choosing which changes go into the next commit.
2. `git commit` records the staged changes as a commit.

So your work can be in three places. The Git reference pages use these names for them. ([git-restore](https://git-scm.com/docs/git-restore), [git-reset](https://git-scm.com/docs/git-reset))

| Place | What it holds |
|---|---|
| **Working tree** | The files in your folder, as you see and edit them. |
| **Index** (also called the staging area) | The changes you have staged with `git add`, waiting for the next commit. |
| **Commits** | The saved snapshots, kept inside `.git`. |

Remember these three places. Every "undo" command in section 3.8 is defined by which of them it changes.

One more name: **`HEAD`**. In this lesson, read `HEAD` as "where you are now": the latest commit on the branch you are working on. (This one-line reading is the content team's wording. The docs pages in the brief use `HEAD` in exactly this sense, for example "where HEAD used to be two moves ago", but do not give a one-line definition. ([git-reflog](https://git-scm.com/docs/git-reflog)))

**`HEAD~N`** appears in the docs' examples, such as `git revert HEAD~3` and `git reset --soft HEAD~5`. Read `HEAD~3` as "the commit three steps back from `HEAD`". (Content team's reading. The brief did not open the page that defines this notation, so check it in the lab with `git log --oneline`. ([git-revert](https://git-scm.com/docs/git-revert), [git-reset](https://git-scm.com/docs/git-reset)))

**`git log --oneline`** lists your commits, one line each: a short hash and the title. ([git-log](https://git-scm.com/docs/git-log))

An **untracked** file is one Git has not been told about yet. (Content team's wording; the brief did not source a definition. `git reset --hard` "may overwrite untracked files", per [git-reset](https://git-scm.com/docs/git-reset).) Files matched by `.gitignore` are skipped by `git add` by default. ([git-add](https://git-scm.com/docs/git-add))

### 3.3 The branch

**Branches** are "multiple lines of development". Developers use them to propose changes without affecting production code. ([about-git](https://docs.github.com/en/get-started/using-git/about-git))

In practice: the branch called `main` holds the code everyone trusts. You make a new branch, do your work there, and `main` stays untouched until your work is accepted.

The default name of the first branch is currently `master`, and will change to `main` in Git 3.0. This lesson uses `main`. You get it in one of two ways. ([git-init](https://git-scm.com/docs/git-init))

- Per repository: `git init -b main` (long form `--initial-branch=main`).
- Once for all new repositories: `git config --global init.defaultBranch main`.

If you give both, `-b` wins. ([git-init](https://git-scm.com/docs/git-init))

To create a branch and move onto it, use `git switch -c <new-branch>`. The `-c` means `--create`. It does the same as `git branch <new-branch>` followed by `git switch <new-branch>`. To go back to the branch you were on before, use `git switch -`. ([git-switch](https://git-scm.com/docs/git-switch))

Git protects you here. `git switch` is aborted if it would lose your local changes, unless you pass `--discard-changes` or `--merge`. ([git-switch](https://git-scm.com/docs/git-switch))

### 3.4 Merging

**Merging** combines branches. The command is `git merge`. ([about-git](https://docs.github.com/en/get-started/using-git/about-git))

There are two outcomes when a merge goes well. ([git-merge](https://git-scm.com/docs/git-merge))

- **Fast-forward.** If the branch you are on has no new commits of its own (it is an "ancestor" of the commit you merge in), Git just moves `HEAD` forward. No extra commit is made. The option `--no-ff` turns this off.
- **Merge commit.** If both branches have new commits, and the changes do not overlap, Git combines them cleanly and records the result.

### 3.5 The conflict

A **conflict** happens when both branches changed the same area of a file. Git "cannot randomly pick one side", so it stops and asks you to decide. Changes that do not overlap merge cleanly. ([git-merge](https://git-scm.com/docs/git-merge))

A conflict is not an error in Git and not a sign you did something wrong. It is Git asking a question only a person can answer: which text is right?

Git writes the question into the file itself, using three **conflict markers**. ([resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line))

```text
If you have questions, please
<<<<<<< HEAD
open an issue
=======
ask your question in IRC.
>>>>>>> branch-a
```

File content copied from the docs, not a script. Source: [resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line)

Not run by the content team — you will run and verify it in the lab.

Read it like this. ([resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line))

| Marker | Meaning |
|---|---|
| `<<<<<<< HEAD` | The conflict starts. The page says "the changes from the HEAD or base branch appear after `<<<<<<< HEAD`". |
| `=======` | The split. The text below it is from the other branch. |
| `>>>>>>> branch-a` | The conflict ends. `branch-a` is the name of the other branch. |

The page's wording is "HEAD or base branch". It does not say "current branch". Reading it as "the branch you are on" is the content team's reading: when you run `git merge` on your branch, `HEAD` is that branch, so the text after `<<<<<<< HEAD` is your side. Check this in the lab.

The first line, "If you have questions, please", is outside the markers. Both branches agree on it.

### 3.6 The remote and pushing

So far everything is on your machine. A **remote** is a copy of the repository that lives somewhere else, for example on GitHub. `git push` sends your local commits on a branch to the remote repository. ([about-git](https://docs.github.com/en/get-started/using-git/about-git))

The remote is usually given the short name `origin`. The GitHub quickstart pushes the current branch with `git push --set-upstream origin HEAD`. ([quickstart](https://docs.github.com/en/repositories/creating-and-managing-repositories/quickstart-for-repositories)) In plain words, this pushes the current branch to `origin`. The `--set-upstream` flag (short `-u`) also links your local branch to the remote one: "For every branch that is up to date or successfully pushed, add upstream (tracking) reference, used by argument-less git-pull and other commands." ([git-push](https://git-scm.com/docs/git-push)) Section 3.9 explains what that link is.

To connect a repository you already have to a remote, use `git remote add <name> <URL>`, for example `git remote add origin <URL>`. ([git-remote](https://git-scm.com/docs/git-remote))

### 3.7 The pull request

A **pull request** (**PR**) proposes and discusses changes. It always names two different branches. ([creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request))

- The **base** branch: "the branch where your changes will be merged". Usually `main`.
- The **compare** branch (the command line calls it **head**): "your topic branch containing the changes".

A pull request is a feature of GitHub, not of Git itself. That is why the pull request step needs a GitHub account, while everything else in this lesson works on your machine alone.

A **draft** pull request is one you open before the work is ready, to show it early. ([creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request))

### 3.8 Undoing a bad change

There is no single "undo" in Git. Which command you use depends on how far the bad change has travelled. The table below is ordered from "least far" to "furthest".

The *ordering by situation* is the content team's teaching advice. What each command does comes from the Git reference pages cited in each row.

| Situation | Command | What it does |
|---|---|---|
| Edited a file, not staged | `git restore <path>` | Restores the working-tree file from the index. Your edit is discarded. ([git-restore](https://git-scm.com/docs/git-restore)) |
| Staged with `git add`, not committed | `git restore --staged <path>` | Restores the index only, from `HEAD` by default. The change is unstaged but still in your file. ([git-restore](https://git-scm.com/docs/git-restore)) |
| Committed, only on your machine | `git reset` | Moves back to an earlier commit. Three modes, below. ([git-reset](https://git-scm.com/docs/git-reset)) |
| Committed and already pushed or shared | `git revert <commit>` | Records a new commit that undoes the changes of an existing commit. History is kept. ([git-revert](https://git-scm.com/docs/git-revert)) |

**The three modes of `git reset`.** ([git-reset](https://git-scm.com/docs/git-reset))

| Mode | Working tree | Index |
|---|---|---|
| `--soft` | Unchanged | Unchanged |
| `--mixed` (the default) | Unchanged | Reset, so nothing is staged |
| `--hard` | Files overwritten to match the commit. May overwrite untracked files. | Reset |

`--hard` is the dangerous one, because it overwrites your files. The other two leave your files alone.

**Why `revert` for shared work.** `git revert` adds history instead of rewriting it. Other people who already have the bad commit just receive one more commit that undoes it. (The "use revert once it is shared" rule is the content team's advice. The fact behind it, that revert records new commits and keeps history, is from the docs. ([git-revert](https://git-scm.com/docs/git-revert)))

**The safety net: the reflog.** Reflogs record when branch tips and other references were updated on your machine. `HEAD@{2}` means "where HEAD used to be two moves ago". ([git-reflog](https://git-scm.com/docs/git-reflog)) So a commit you "lost" with a reset can often still be found there. It does not last for ever: see section 7.

### 3.9 Fetch, pull, tracking branches and upstream (added 2026-11, deepening)

**Remote-tracking branches** are "references to the state of remote branches. They're local references that you can't move; Git moves them for you whenever you do any network communication". Their names look like `<remote>/<branch>`, for example `origin/main`. ([Pro Git: remote branches](https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches))

**`git fetch <remote>`** "fetches any data from it that you don't yet have, and updates your local database, moving your `origin/master` pointer". It "will not modify your working directory at all". ([Pro Git](https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches)) Details from the manual: ([git-fetch](https://git-scm.com/docs/git-fetch))

- The default refspec (a rule that maps remote names to local names) copies `refs/heads/*` on the remote into `refs/remotes/origin/*`.
- With no remote named, `origin` is used "unless there's an upstream branch configured for the current branch".
- The fetched ref names are written to `.git/FETCH_HEAD`.
- `--all` fetches every remote. `-p` / `--prune` first removes "any remote-tracking references that no longer exist on the remote".

**`git pull`** is fetch then integrate: "First, `git pull` runs `git fetch` ... Then it integrates that branch into the current branch." Pro Git calls it "essentially a `git fetch` immediately followed by a `git merge` in most cases". The four modes: ([git-pull](https://git-scm.com/docs/git-pull), [Pro Git](https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches))

| Flag | What it runs |
|---|---|
| `--ff-only` | Fails "if your local branch has diverged from the remote branch" |
| `--rebase` | `git rebase` (rebase: replays your commits on top of another tip; see 3.11) |
| `--no-rebase` | `git merge` |
| `--squash` | `git merge --squash` |

Config keys are `pull.rebase`, `pull.squash` and `pull.ff`. A conflicted pull is abandoned with `git merge --abort` or `git rebase --abort`. ([git-pull](https://git-scm.com/docs/git-pull))

**Say your mode out loud (corrected 2026-12).** Under `--ff-only` the page says: "Only update to the new history if there is no divergent local history. This is the default when no method for reconciling divergent histories is provided (via the `--rebase` flags)." So per this page, a plain `git pull` with no `--rebase` flag or config acts as `--ff-only` and fails if your branch has diverged. The "This is the default" sentence under `--rebase` belongs to the value `true`: a bare `--rebase` means `--rebase=true`. The page is not self-contradicting. It does not state a default for the `pull.rebase` config key, and it does not contain Git's "divergent branches" hint text, so that text is not quoted here. ([git-pull](https://git-scm.com/docs/git-pull)) Still, set `pull.rebase` yourself, or pass a flag every time. The reason is the content team's: the behaviour of a plain `git pull` has differed across Git versions and machines, and what an unset `pull.rebase` does on older versions is not on that page.

**Tracking branch and upstream.** A local branch checked out from a remote-tracking branch is a "tracking branch". The branch it tracks is its "upstream branch". On one, `git pull` knows which server to fetch from and which branch to merge. `@{upstream}` (short `@{u}`) names the upstream, for example `git merge @{u}`. ([Pro Git](https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches))

- Set or change it on an existing branch: `git branch -u origin/serverfix` (long form `--set-upstream-to`). Git prints `Branch serverfix set up to track remote branch serverfix from origin.`
- `git checkout --track origin/serverfix` creates and tracks. `git checkout serverfix` does the same if the name matches exactly one remote.
- `git branch -vv` lists each branch's upstream and ahead/behind counts, for example `[origin/iss53: ahead 2]`. The numbers are "only since the last time you fetched", so run `git fetch --all; git branch -vv` for current numbers. ([Pro Git](https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches))

**What a bare `git push` does** depends on `push.default`. Values: `simple` (default since Git 2.0; "push the current branch with the same name on the remote"), `current`, `upstream`, `nothing`, `matching` (the old default) and `tracking` (a deprecated synonym for `upstream`). ([git-push](https://git-scm.com/docs/git-push))

**A rejected push.** The page explains: "only fast-forward updates are allowed, which means the destination must be an ancestor of the source commit." In plain words: the remote has a commit you do not have, so your push would throw it away, and Git refuses. The git-push page does not print the literal `[rejected] ... (non-fast-forward)` line, so note the exact text you see in the lab. ([git-push](https://git-scm.com/docs/git-push))

**Delete a remote branch:** `git push origin --delete serverfix` (the same as pushing a refspec with a leading colon). The server "will generally keep the data there for a while until a garbage collection runs", so an accidental delete is often recoverable. ([Pro Git](https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches), [git-push](https://git-scm.com/docs/git-push))

### 3.10 Merging a pull request: merge, squash, rebase (added 2026-11, deepening)

When a PR is approved, GitHub offers three **merge methods**. ([about-pull-request-merges](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges))

| Method | What lands on the base branch | Trade-off |
|---|---|---|
| **Merge commit** | "all commits from the feature branch are added to the base branch in a merge commit" (uses `--no-ff`) | Keeps every commit and adds an explicit merge point |
| **Squash and merge** | The PR's commits are "squashed into a single commit" (uses fast-forward merging) | "intermediate commits from the pull request are not preserved as separate commits on the base branch" |
| **Rebase and merge** | "adds each commit from the pull request branch onto the base branch without creating a merge commit" | Linear history |

More facts from the same page:

- Rebase and merge is not the same as plain `git rebase`. It "Always updates the committer information and creates new commit SHAs" (SHA: the full commit hash, shown short by `git log --oneline`; see 3.13), and it drops commits that were empty to begin with.
- Squash and merge and rebase and merge each need the repository to allow that method.
- Squash merging suits short-lived branches. On long-running branches, later PRs can conflict with commits that were already squashed (the page's warning).
- **Indirect merge:** a PR is marked `merged` if its head commits become reachable from the base branch outside that PR (another PR, a direct push), "even if branch protection rules" were not satisfied.

**The CLI.** `gh pr merge [<number> | <url> | <branch>] [flags]`. With no argument it selects the PR for the current branch. ([gh pr merge](https://cli.github.com/manual/gh_pr_merge))

| Flag | Meaning |
|---|---|
| `-m` / `--merge`, `-s` / `--squash`, `-r` / `--rebase` | Choose the method |
| `--auto` / `--disable-auto` | Merge once required conditions are met / turn that off |
| `-d` / `--delete-branch` | Delete the branch, local and remote |
| `--admin` | Merge even if requirements are not met |
| `-t` / `--subject`, `-b` / `--body`, `-F` / `--body-file`, `-A` / `--author-email` | Set the commit text and author email |
| `--match-head-commit <SHA>` | Merge only if the PR head matches that SHA |

The merge queue feature is not mentioned on the about-pull-request-merges page, so it is not covered here.

Team advice (not from the docs): squash for short PRs with noisy commits, merge commit when individual commits matter, rebase and merge for linear history. Pick one per repo and say so in the README.

### 3.11 Rebase, force-with-lease and stash (added 2026-11, deepening)

**Rebase** means "Reapply commits on top of another base tip". Git lists the commits on your branch that are not in `<upstream>`, checks out `<upstream>` detached, replays each commit "similar to running `git cherry-pick`", then points the branch at the final commit. The result is new commits (A', B', C'), not the old ones moved. ([git-rebase](https://git-scm.com/docs/git-rebase))

- **On conflict**, rebase "will stop at the first problematic commit and leave conflict markers". Then: `git rebase --continue` (after resolving and adding), `--skip` (skip the current patch), `--abort` ("reset HEAD to the original branch"), or `--quit` (abort but HEAD is not reset).
- **`--onto <newbase>`** sets the starting point for the new commits. `git rebase --onto master next topic` moves `topic` from `next` onto `master`.
- **Interactive rebase**, `git rebase -i HEAD~5`, opens a todo list. Commands: `pick` (keep), `reword` (edit the message), `edit` (stop to amend), `squash` (combine, concatenate messages), `fixup` (combine, drop the message), `drop` (remove the commit, or delete the line). Do not edit the commit names on the lines. `--exec "make test"` runs a command after each commit.
- **`--autosquash`** squashes commits whose messages start with `squash! `, `fixup! ` or `amend! `. Create them with `git commit --fixup=<commit>`. Config: `rebase.autoSquash`.
- **`--update-refs`** force-updates other branches that point at rebased commits. Config: `rebase.updateRefs`. ([git-rebase](https://git-scm.com/docs/git-rebase))

**The golden warning.** "Rebasing (or any other form of rewriting) a branch that others have based work on is a bad idea: anyone downstream of it is forced to manually fix their history." The page's recovery for downstream users is `git rebase --onto subsystem subsystem@{1}`, using the old tip from the reflog. In that hard case "a commit that was removed via `git rebase --interactive` will be resurrected". ([git-rebase](https://git-scm.com/docs/git-rebase))

**Pushing a rebased branch.** After you rebase an already-pushed branch, a plain push is refused (it is not a fast-forward). `--force` "disables that check, the other safety checks in PUSH RULES below, and the checks in `--force-with-lease`. It can cause the remote repository to lose commits". ([git-push](https://git-scm.com/docs/git-push))

`--force-with-lease` is the safer option. It overrides the restriction only "if the current value of the remote ref is the expected value. `git push` fails otherwise." ([git-push](https://git-scm.com/docs/git-push))

- Bare `--force-with-lease` compares against your remote-tracking branch.
- `--force-with-lease=<refname>:<expect>` names the expected value. An empty `<expect>` means the ref must not exist.
- The page says forms other than the explicit `:<expect>` form "are still experimental and their semantics may change".
- `--force-if-includes` forces only "if the tip of the remote-tracking ref has been integrated locally". It does nothing without `--force-with-lease`, or with the explicit `:<expect>` form. Config: `push.useForceIfIncludes`.

Content team's reading, not stated by the page: a background `git fetch` moves the remote-tracking ref, so bare `--force-with-lease` can then pass without you having looked at the new remote commits. The explicit `:<expect>` form and `--force-if-includes` close that gap.

**Stash** sets work aside. `git stash` "record[s] the current state of the working directory and the index" and reverts the working directory to match `HEAD`. With no arguments it equals `git stash push`. ([git-stash](https://git-scm.com/docs/git-stash))

| Subcommand | Does |
|---|---|
| `push [-m <message>]` | Save and clean. (`save` is deprecated in favour of `push`.) |
| `list` | Show entries. `stash@{0}` is the newest. Format: `stash@{0}: WIP on submit: 6ebd0e2... ...` |
| `show` | Show an entry |
| `pop` | Apply and remove |
| `apply` | Apply and keep |
| `drop`, `clear` | Delete one or all |
| `branch <branchname> [<stash>]` | New branch from the original commit, apply, then drop |

- Untracked and ignored files are **not** stashed by default. `-u` / `--include-untracked` adds untracked files. `-a` / `--all` adds ignored and untracked. `-k` / `--keep-index`, `-S` / `--staged` and `-p` / `--patch` select other parts. `--index` on pop or apply tries to restore the index too.
- If `pop` hits conflicts, "it is not removed from the stash list. You need to resolve the conflicts by hand and call `git stash drop` manually afterwards." `apply`, `pop` and `branch` exit with status 1 on conflicts.
- Entries lost with `git stash clear` "may be impossible to recover". ([git-stash](https://git-scm.com/docs/git-stash))

### 3.12 Cherry-pick, tags, semantic versions and bisect (added 2026-11, deepening)

**Cherry-pick.** `git cherry-pick <commit>...` applies "the change each one introduces, recording a new commit for each". It needs a clean working tree. ([git-cherry-pick](https://git-scm.com/docs/git-cherry-pick))

- `-x` appends "(cherry picked from commit ...)" to the message. It works only for conflict-free picks and is useful between public branches, such as a backport.
- `-n` / `--no-commit` applies without committing. `-m <parent-number>` is required to pick a merge commit (counting from 1).
- `--continue`, `--skip`, `--abort`, `--quit` control a stopped sequence.
- In a conflict, `HEAD` stays at the last good commit, `CHERRY_PICK_HEAD` points at the difficult commit (unless `--no-commit`), and the conflicting files carry markers.
- Ranges: `git cherry-pick ..master` applies commits that are ancestors of `master` but not of `HEAD`.

**Tags.** A lightweight tag "is simply a name for an object". Annotated tags (`-a`, `-s`, `-u`) hold a date, tagger, message and optional signature. "Annotated tags are meant for release while lightweight tags are meant for private or temporary object labels", and `git describe` ignores lightweight tags by default. `-m` implies `-a`. `git tag <tagname> [<commit>]` defaults to `HEAD`. `-d` deletes. `-l`, or no arguments, lists. ([git-tag](https://git-scm.com/docs/git-tag))

- Re-tagging a tag others have fetched: Git does not change tags behind users' backs. "The sane thing. Just admit you screwed up, and use a different name." ([git-tag](https://git-scm.com/docs/git-tag))
- `git push --tags` pushes "All refs under `refs/tags`" in addition to any listed refspecs. Whether a plain `git push` sends tags is not stated on the pages read, so push tags explicitly. ([git-push](https://git-scm.com/docs/git-push))

**Semantic Versioning 2.0.0.** Increment MAJOR "when you make incompatible API changes", MINOR "when you add functionality in a backward compatible manner", PATCH "when you make backward compatible bug fixes". `0.y.z` is initial development: "Anything MAY change at any time". A pre-release looks like `1.0.0-alpha.1`. ([semver.org](https://semver.org/))

**Bisect.** `git bisect` uses binary search to find the commit that introduced a bug. ([git-bisect](https://git-scm.com/docs/git-bisect))

- Steps: `git bisect start`, `git bisect bad`, `git bisect good <rev>`, then repeat as Git checks out commits. Git prints lines like `Bisecting: 675 revisions left to test after this (roughly 10 steps)`. It ends by printing the first bad commit. `git bisect reset` returns you to the original `HEAD`.
- `old` and `new` can replace `good` and `bad`, but you cannot mix the two pairs in one session.
- **`git bisect run <cmd>`** automates it. Exit code 0 means good/old. 1 to 127, except 125, means bad/new. 125 means "cannot test, skip". Any other code aborts the bisect, including 128 and above and `exit(-1)` (which gives 255).

### 3.13 Git internals: objects, refs and detached HEAD (added 2026-11, deepening)

"Git is a content-addressable filesystem": a key-value store where content goes in and a unique key comes back. ([Pro Git: objects](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects))

- `git hash-object -w --stdin` stores content in `.git/objects` and prints a 40-character SHA-1 (a hash of the content plus a header). Each object is one file: the directory name is the first 2 characters, the file name is the remaining 38.
- **Blob:** file content, with no file name. **Tree:** entries of blob or subtree hash plus mode, type and file name (like a directory). **Commit:** a top-level tree, parent commits, author and committer, and a message.
- `git cat-file -t <sha>` prints the type. `git cat-file -p <sha>` prints the content. (The page excerpt read did not define the tag object, so it is not defined here.) ([Pro Git: objects](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects))

**Refs.** A branch is "a simple pointer or reference to the head of a line of work": a file under `.git/refs/heads/`. The safe way to move one is `git update-ref refs/heads/master <sha>`. ([Pro Git: references](https://git-scm.com/book/en/v2/Git-Internals-Git-References))

**`HEAD`, precisely.** `HEAD` "is a symbolic reference to the branch you're currently on". `cat .git/HEAD` gives `ref: refs/heads/master`, and `git symbolic-ref HEAD` reads it. When `HEAD` instead holds a SHA-1 (you checked out a tag, a commit or a remote branch), the repository is in **detached HEAD** state. This is the exact meaning behind the one-line reading in section 3.2. ([Pro Git: references](https://git-scm.com/book/en/v2/Git-Internals-Git-References))

- A lightweight tag is a ref under `refs/tags` that never moves. An annotated tag is a tag object, and the ref points at that object, not at the commit.
- Remote-tracking refs live under `refs/remotes/` and are read-only: you can check one out, but `HEAD` will not point symbolically at it.

**Detached HEAD is a trap for new commits.** The git-checkout page: commits made there are referenced only by `HEAD`. After you switch away, "nothing refers to commit `f`. Eventually commit `f` (and by extension commit `e`) will be deleted by the routine Git garbage collection process, unless we create a reference". To keep them: `git switch -c foo` (or `git checkout -b foo`), which leaves detached state; `git branch foo` or `git tag foo` keep the commits but leave `HEAD` detached. After moving away, find the commit with `git reflog -2 HEAD` or `git log -g -2 HEAD`. ([git-checkout](https://git-scm.com/docs/git-checkout))

`git switch --detach [<start-point>]` is for "inspection and discardable experiments", for example `git switch --detach HEAD~3`, which prints `HEAD is now at 9fc9555312 ...`. To keep the work, run `git switch -c good-surprises`. ([git-switch](https://git-scm.com/docs/git-switch))

### 3.14 Reviewing, CODEOWNERS and team workflow (added 2026-11, deepening)

**Reviewing a PR.** Open the "Files changed" tab, add line comments, and use "Start a review" so comments stay pending and visible only to you. Mark files "Viewed". Then choose "Review changes": **Comment** (feedback only), **Approve**, or **Request changes** ("must be addressed before the pull request can be merged"). "Request changes" is "purely informational" unless a ruleset or branch protection requires PR reviews. "Pull request authors cannot approve their own pull requests." ([reviewing a PR](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/reviewing-proposed-changes-in-a-pull-request))

**CODEOWNERS** is a file that names who must review which paths. ([about-code-owners](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners))

- Location: `.github/`, the repo root or `docs/` (the first found is used), on the PR's base branch.
- Syntax: a pattern, then `@username` or `@org/team-name`. "the last matching pattern takes the most precedence". A pattern with no owner un-owns that path.
- Owners need explicit `write` access. They are requested automatically on PRs that touch their files, but not on drafts.
- "Require review from Code Owners" is a branch protection setting (rulesets are an alternative). Approval from any one listed owner suffices.
- Limits: 3 MB (over that, the file "will not be loaded"). A line with invalid syntax is skipped. An owner who does not exist or lacks access is not assigned. gitignore features that do **not** work: the `\#` escape, `!` negation and `[ ]` ranges. Paths are case sensitive.

**GitHub flow** is "a lightweight, branch-based workflow": create a branch with a short descriptive name (for example `increase-test-timeout`), make changes (commit and push often; ideally each commit is one isolated, complete change), open a PR (summary, the problem it solves, linked issues; keyword links close the issue on merge; a draft is allowed), address review comments, merge, delete the branch. "Make a separate branch for each set of unrelated changes." ([GitHub flow](https://docs.github.com/en/get-started/using-github/github-flow))

**Writing a reviewable PR.** "Small, focused pull requests are easier to review and safer to merge." Explain why the change is needed, what changed, and where reviewers should focus. Review your own diff first and confirm builds or tests ran. ([helping others review](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/getting-started/helping-others-review-your-changes))

**Trunk-based development** (a community advocacy source, one position): "developers collaborate on code in a single branch called 'trunk'" and resist long-lived development branches. Short-lived branches are used for review and build checks. CI means "all team members commit to trunk at least once every 24 hours", and feature flags are recommended. The site says to do this "instead of GitFlow". It gives no branch-length number. ([trunkbaseddevelopment.com](https://trunkbaseddevelopment.com/))

**Conventional Commits 1.0.0.** Message shape: `<type>[optional scope]: <description>`, a blank line, an optional body, optional footers. `fix` maps to PATCH and `feat` to MINOR. A breaking change (footer `BREAKING CHANGE: ...` or `!` before the colon, as in `feat!: ...`) maps to MAJOR. ([conventionalcommits.org](https://www.conventionalcommits.org/en/v1.0.0/)) Team advice: adopt it only if a tool, such as a changelog or release generator, reads it.

### 3.15 A leaked secret, and push protection (added 2026-11, deepening)

**Step one is to revoke or rotate.** "you need to revoke and/or rotate that secret". That may solve the problem without rewriting history. ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository))

**Step two, if you also want it out of history:** `git-filter-repo`. The page says version 2.47 or later, because `--sensitive-data-removal` needs it. `git-filter-repo` is a separate tool, not part of core Git. The install route was not opened. ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository))

```sh
git-filter-repo --sensitive-data-removal --invert-paths --path PATH-TO-YOUR-FILE-WITH-SENSITIVE-DATA
git-filter-repo --sensitive-data-removal --replace-text ../passwords.txt
git push --force --mirror origin
```

Not run by the content team — you will run and verify it in the lab. (These are the page's commands, in one block. Use the git path of the file, plus earlier paths if it was renamed. The first deletes a file from all history. The second replaces text listed in a file. The push needs your approval. Labelled learning prototype: do not run it on a real repo without a backup.)

**Why history rewrite is only cleanup.** ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository))

- Pushes to `refs/pull/` fail because GitHub marks them read-only.
- Data can still live in clones and forks, in cached views via SHA-1, and in PRs that reference old commits. GitHub Support can dereference PRs, run garbage collection and remove cached views.
- An old clone followed by `git pull` and `git push` can restore the data. Collaborators must rebase, not merge ("One merge commit could reintroduce some or all of the tainted history"). Merge or close open PRs first. All affected commit hashes change, and commit and tag signatures are removed.

**Push protection** "blocks pushes that contain secrets" at push time. By default, anyone with write access can bypass it by giving one reason: "It's used in tests" (closed alert), "It's a false positive" (closed alert), or "I'll fix it later" (open alert). Delegated bypass changes that default: bypass can be restricted to designated actors. There are two separate privileges (corrected 2026-12; the page was re-read in the last review): **"Bypass privileges"** lets an actor bypass push protection and review or approve other contributors' bypass requests. **"Exemption from push protection"** lets an actor push without triggering push protection at all. They are not two names for one thing. User-level push protection is on by default for public repositories. Repository-level push protection "Requires GitHub Secret Protection to be enabled", is off by default, and must be enabled by an admin, org owner, security manager or enterprise owner. Whether Secret Protection is available or free on a personal private repository was **not verified**, so it may cost money. Do not depend on it in the lab. Coverage: command-line pushes, GitHub UI commits and file uploads. REST API requests are covered for partner, generic and custom patterns, but not for AI-detected secrets. The GitHub MCP server is covered for the same pattern types, but only for public repositories. The AI-detected secrets part (unstructured secrets such as passwords) is "in public preview and subject to change". ([about push protection](https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection)) Pre-commit scanner tools were not opened, so none is taught here.

**Secret scanning alerts (added 2026-12, deepening)** cover leaks after the fact. When secret scanning detects a credential leak, GitHub generates an alert on the repository's "Security and quality" tab with details about the exposed credential. Partner secrets are reported directly to the provider (who can, for example, revoke the credential) and "aren't displayed in your repository alerts". Scanning runs automatically for free on public repositories. Organization-owned private and internal repositories need GitHub Secret Protection on GitHub Team or Enterprise Cloud. User-owned repositories are covered only on Enterprise Cloud with Enterprise Managed Users, or Enterprise Server with Secret Protection enabled. The page says to rotate the affected credential right away, and that removing the secret from history "is time-intensive and often unnecessary if you've already revoked the credential". **Not verified:** who is notified about repository alerts, and how alerts are closed (including the resolution reasons). The page did not say. Read the live page before relying on either. ([about secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning))

---

## 4. Architecture and execution flow

### Diagram: where your work lives, and what moves it

```mermaid
flowchart LR
    WT["Working tree<br/>(your files)"]
    IX["Index<br/>(staged changes)"]
    LC["Local commits<br/>(inside .git)"]
    RM["Remote repository<br/>(for example GitHub)"]
    PR["Pull request<br/>(base <- compare)"]

    WT -- "git add" --> IX
    IX -- "git commit" --> LC
    LC -- "git push (needs your approval)" --> RM
    RM -- "gh pr create (needs your approval)" --> PR

    IX -. "git restore --staged" .-> WT
    LC -. "git reset" .-> IX
    LC -. "git revert = one more commit" .-> LC
```

Solid arrows move work forward. Dotted arrows are the undo commands from section 3.8.

### Diagram: two branches that conflict

```text
            main:      A --- C  ("open an issue")          <- you are here (HEAD)
                        \
            branch-a:    B      ("ask your question in IRC.")

A = first commit. B and C both changed the same line of the same file.
git merge branch-a  ->  Git stops: conflict in that file.
You edit the file, git add, git commit  ->  the merge is recorded.
```

### Step by step: from an empty folder to a merged change

1. **You run `git init -b main`.** Git creates the `.git` directory and an initial branch called `main` with no commits. ([git-init](https://git-scm.com/docs/git-init))
2. **You create a file and run `git add`.** The change moves from the working tree into the index. ([about-git](https://docs.github.com/en/get-started/using-git/about-git))
3. **You run `git commit`.** Git records the staged changes as a snapshot. ([about-git](https://docs.github.com/en/get-started/using-git/about-git))
4. **You run `git switch -c <branch>`.** Git creates the branch and switches to it. ([git-switch](https://git-scm.com/docs/git-switch))
5. **You edit, `git add` and `git commit` on the branch.** `main` does not change. ([about-git](https://docs.github.com/en/get-started/using-git/about-git))
6. **You push the branch** with `git push`. Your local commits on that branch are sent to the remote. This step needs your approval. ([about-git](https://docs.github.com/en/get-started/using-git/about-git))
7. **You open a pull request** with base `main` and compare set to your branch. This step needs your approval. ([creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request))
8. **The branches are merged.** If `main` has not moved, the merge is a fast-forward. If both moved without overlap, they combine cleanly. If both changed the same area, there is a conflict. ([git-merge](https://git-scm.com/docs/git-merge))

### Step by step: what happens inside a conflict

1. **You run `git merge <other-branch>`.** Git finds an area that both sides changed. It cannot pick a side. ([git-merge](https://git-scm.com/docs/git-merge))
2. **Git writes the three markers into the file** and stops with the merge unfinished. ([resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line))
3. **You run `git status`.** The file is listed as "both modified". ([resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line))
4. **You open the file and decide.** Keep one side, keep the other, or write new text. Then delete all three markers. ([resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line))
5. **You run `git add .`** to tell Git the file is resolved. ([resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line))
6. **You run `git commit -m "..."`** to record the merge. `git merge --continue` also concludes the merge after you have added the resolved files. ([resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line), [git-merge](https://git-scm.com/docs/git-merge))

**The way out.** If you would rather not resolve it now, `git merge --abort` tries to reconstruct the state from before the merge. This is why the docs recommend saving your work before you run `git merge`: the abort has a clean state to return to. The docs name two ways: committing, or stashing (setting work aside without committing it). Commit first, or stash as taught in section 3.11. ([git-merge](https://git-scm.com/docs/git-merge))

### Internals: fetch, pull, rebase and refs (added 2026-11, deepening)

```text
remote (origin)         your repo (.git)                       your files
main: A-B-D     --fetch-->  refs/remotes/origin/main = D
                            refs/heads/main          = C   (A-B-C)
                                  |
                  pull = fetch, then ONE of:  merge (M)   |  rebase (C')  |  --ff-only (fails: diverged)

HEAD file:  ref: refs/heads/main   --> branch file holds a commit SHA
detached:   HEAD file holds a SHA directly (no branch name)
```

Step by step ([git-fetch](https://git-scm.com/docs/git-fetch), [git-pull](https://git-scm.com/docs/git-pull), [git-rebase](https://git-scm.com/docs/git-rebase), [Pro Git: references](https://git-scm.com/book/en/v2/Git-Internals-Git-References)):

1. **`git fetch`** copies `refs/heads/*` on the remote into `refs/remotes/origin/*` and records names in `.git/FETCH_HEAD`. Your working directory is untouched.
2. **You inspect.** `git log HEAD..origin/main` shows what you do not have yet. (Content team's suggestion.)
3. **You integrate.** `git pull` does this for you with merge, rebase, squash or `--ff-only`, as set by flag or by `pull.rebase`, `pull.squash`, `pull.ff`.
4. **A rebase replays.** Git lists your commits not in the upstream, checks out the upstream detached, replays each commit, then moves your branch name to the last new commit. Old commits are left behind, so the branch is no longer a fast-forward of what you pushed.
5. **The push is refused** if the remote branch is not an ancestor of what you send. You then use `--force-with-lease`, which fails if the remote ref is not the value you expected. ([git-push](https://git-scm.com/docs/git-push))
6. **Detached HEAD** appears when `HEAD` holds a SHA instead of `ref: refs/heads/<name>`. New commits there are reachable only from `HEAD` until you give them a name.

---

## 5. Small working example

One practice session, shown in four parts. Run it in a throwaway folder, not in a real project. Parts 1 to 3 never leave your machine. Part 4 does, and needs your approval.

We create the conflict on purpose, by editing the same line on two branches. That is the fastest way to learn it.

**Before Part 1:** Git must know your name and email, because every commit uses them. Part 1 sets them for this repository only, so it does not change your other projects. ([Pro Git setup](https://git-scm.com/book/en/v2/Getting-Started-First-Time-Git-Setup)) Use your own details, not the sample ones.

### Part 1 — a repository, a branch and a deliberate conflict (learning prototype)

```sh
mkdir git-practice
cd git-practice
git init -b main
git config user.name "Your Name"
git config user.email "you@example.com"

printf "If you have questions, please\ncontact us.\n" > README.md
git add .
git commit -m "Add README"

git switch -c branch-a
printf "If you have questions, please\nask your question in IRC.\n" > README.md
git add .
git commit -m "Point questions to IRC"

git switch -
printf "If you have questions, please\nopen an issue\n" > README.md
git add .
git commit -m "Point questions to issues"

git merge branch-a
git status
```

Not run by the content team — you will run and verify it in the lab.

Assembled by the content team from commands on the pages cited below. The `mkdir`, `cd` and `printf` lines are ordinary shell commands that make the folder and write the file. They are our scaffolding, not from the Git docs. The file text is chosen so that the result should match the docs' conflict sample in section 3.5. Sources: [git-init](https://git-scm.com/docs/git-init), [git-switch](https://git-scm.com/docs/git-switch), [git-merge](https://git-scm.com/docs/git-merge), [resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line)

**What each important part does**

- `git init -b main` creates the repository with `main` as the first branch, whatever your Git's default is. ([git-init](https://git-scm.com/docs/git-init))
- `printf ... > README.md` writes a two-line file. Line 1 never changes. Line 2 is the line we will fight over.
- `git config user.name` and `git config user.email` (no `--global`) store your identity in this repository's `.git/config` only. ([Pro Git setup](https://git-scm.com/book/en/v2/Getting-Started-First-Time-Git-Setup), [git-config](https://git-scm.com/docs/git-config))
- `git add .` stages changes. The `.` means the current directory, and `git add` on a directory updates the index to match that directory's current state, including new, modified and removed files. `git add` skips ignored files by default. ([git-add](https://git-scm.com/docs/git-add)) `git commit -m "..."` records the staged changes with a message. ([about-git](https://docs.github.com/en/get-started/using-git/about-git))
- `git switch -c branch-a` creates `branch-a` and moves onto it. The second commit is made there. ([git-switch](https://git-scm.com/docs/git-switch))
- `git switch -` returns to the previous branch, `main`. ([git-switch](https://git-scm.com/docs/git-switch))
- The third commit changes line 2 on `main` to different text. Now both branches have changed the same area.
- `git merge branch-a` tries to combine them. Because the same area changed on both sides, expect a conflict. ([git-merge](https://git-scm.com/docs/git-merge))
- `git status` should list `README.md` as "both modified". ([resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line)) The exact wording of the message `git merge` prints was not on the pages the brief read. Note what you see in the lab.

### Part 2 — resolve the conflict (learning prototype)

Open `README.md` in your editor. It should hold the markers from section 3.5. Edit it by hand so that it contains the text you want and none of the three marker lines. For example, keep both suggestions:

```text
If you have questions, please
open an issue or ask your question in IRC.
```

Then tell Git you are done:

```sh
git status
git add .
git commit -m "Resolve merge conflict by incorporating both suggestions"
```

Not run by the content team — you will run and verify it in the lab.

The three commands are unchanged from the docs. The resolved file text is our example of "write new text". Source: [resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line)

**What each important part does**

- Editing the file is the real work. Git does not check that your choice makes sense. It only waits for you to stage the file.
- `git add .` marks the conflict as resolved. ([resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line))
- `git commit -m "..."` records the merge. ([resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line))
- If you get stuck before the commit, `git merge --abort` tries to put things back as they were before the merge. ([git-merge](https://git-scm.com/docs/git-merge))

### Part 3 — undo a bad change, three ways (learning prototype)

```sh
# 1. Staged by mistake: unstage it, then throw the edit away.
printf "oops\n" >> README.md
git add .
git restore --staged README.md
git restore README.md

# 2. Committed by mistake: undo it with a new commit.
printf "a bad line\n" >> README.md
git add .
git commit -m "Bad change"
git revert --no-edit HEAD

git status
```

Not run by the content team — you will run and verify it in the lab.

Based on the docs' one-line examples `git restore --staged hello.c` and `git revert HEAD~3`. What we changed: the file name is `README.md`, and we revert `HEAD` (the latest commit) with `--no-edit`. The `printf` lines are our scaffolding. Sources: [git-restore](https://git-scm.com/docs/git-restore), [git-revert](https://git-scm.com/docs/git-revert)

**What each important part does**

- `printf "oops\n" >> README.md` appends a line. `>>` adds to the file; `>` in Part 1 replaced it.
- `git restore --staged README.md` restores the index only. The change is no longer staged, but the "oops" line is still in your file. ([git-restore](https://git-scm.com/docs/git-restore))
- `git restore README.md` restores the working-tree file from the index. Now the "oops" line is gone. This discards your edit, so be sure. ([git-restore](https://git-scm.com/docs/git-restore))
- `git commit -m "Bad change"` makes a commit we regret.
- `git revert --no-edit HEAD` records a new commit that undoes it. `--no-edit` skips the message editor. The bad commit stays in history, followed by the commit that undoes it. ([git-revert](https://git-scm.com/docs/git-revert))
- `git revert` needs a clean working tree. That is why the block finishes the first undo before starting the second. ([git-revert](https://git-scm.com/docs/git-revert))
- We revert the "Bad change" commit, not the merge commit from Part 2. Reverting a merge commit is a special case: it needs `-m parent-number`. See section 8, mistake 7. ([git-revert](https://git-scm.com/docs/git-revert))

**What Part 3 does not show:** `git reset`. You will try it in the lab, on a backup branch first (section 8, mistake 5).

### Part 4 — push and open a pull request (learning prototype) — NEEDS YOUR APPROVAL

Stop here and decide. These commands create a repository on GitHub and send your work to it. Do not run them, and do not let an assistant run them, until you have approved.

```sh
gh auth login
gh repo create git-practice --private --clone
# ... inside the new clone: make a first commit on main and push it,
#     then make a branch called clarify-questions, commit a change and push that too ...
git push --set-upstream origin HEAD
gh pr create --base main --head clarify-questions --title "Clarify where to ask questions" --body "Why: readers did not know where to ask."
```

Not run by the content team — you will run and verify it in the lab.

This block shows the shape of the route. It is not a complete script: the middle step is a comment, and the lab walks through it. Based on the docs' `gh repo create project-name --public`, `git push --set-upstream origin HEAD` and `gh pr create --base my-base-branch --head my-changed-branch`. What we changed: the names, `--private` instead of `--public`, and the added `--clone`, `--title` and `--body` flags, all of which those pages list. Sources: [gh-auth-login](https://cli.github.com/manual/gh_auth_login), [quickstart](https://docs.github.com/en/repositories/creating-and-managing-repositories/quickstart-for-repositories), [creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request)

**What each important part does**

- `gh auth login` signs the GitHub CLI in to GitHub. By default it uses a browser login. The token goes into the system credential store, or into a plain text file if there is none. ([gh-auth-login](https://cli.github.com/manual/gh_auth_login))
- `gh repo create git-practice --private --clone` creates the repository on GitHub. `--private` keeps it hidden from the public. `--clone` is one of the listed flags; the lab confirms exactly what it leaves on your machine. ([quickstart](https://docs.github.com/en/repositories/creating-and-managing-repositories/quickstart-for-repositories))
- `git push --set-upstream origin HEAD` pushes the current branch to the remote called `origin`. ([quickstart](https://docs.github.com/en/repositories/creating-and-managing-repositories/quickstart-for-repositories))
- `gh pr create` opens the pull request. `--base` is the merge target. `--head` is the branch with your commits. `--title` and `--body` are the title and description. `--draft` would open it as a draft. ([creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request))
- The two branches must be different. A pull request needs two different branches. ([creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request))

**The web route (no `gh` needed).** On GitHub: create the repository with "New repository". After you push a branch, pick the branch, click "Compare & pull request", set base and compare, enter a title and description, and click "Create Pull Request", or choose "Create Draft Pull Request". ([quickstart](https://docs.github.com/en/repositories/creating-and-managing-repositories/quickstart-for-repositories), [creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request))

**The local-only route (no GitHub account).** Using a bare folder as the "remote" is the content team's advice. The commands are from the docs. In a second folder, run `git init --bare` (it creates a bare repository, with no working files). ([git-init](https://git-scm.com/docs/git-init)) Then, inside your practice repository, connect it with `git remote add origin <path-to-bare-folder>`. ([git-remote](https://git-scm.com/docs/git-remote)) Then `git push --set-upstream origin HEAD` works without any account, and nothing leaves your machine. (The brief did not show a local path used as the URL; confirm in the lab.) `git -C <dir> <command>` runs a command as if started in `<dir>`, which lets you inspect the bare folder without moving into it. ([git](https://git-scm.com/docs/git)) The pull request itself cannot be simulated this way. It needs GitHub.

**Merging the open pull request.** This is now covered in section 3.10 (merge methods) and `gh pr merge`. The commands are in section 3.10. What is still not covered: the merge queue feature is not mentioned on the pull-request-merges page, and branch protection "required checks" pages were not opened. ([about-pull-request-merges](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges))

### Part 5 — rebase a branch, and the safer force push (added 2026-11, deepening) (learning prototype)

Use a new throwaway folder. The first block never leaves your machine.

```sh
mkdir rebase-practice && cd rebase-practice
git init -b main
git config user.name "Your Name"
git config user.email "you@example.com"
printf "one\n" > a.txt && git add . && git commit -m "Add a"

git switch -c topic
printf "t\n" > t.txt && git add . && git commit -m "Add t on topic"

git switch main
printf "m\n" > m.txt && git add . && git commit -m "Add m on main"

git switch topic
git log --oneline
git rebase main
git log --oneline
```

Not run by the content team — you will run and verify it in the lab.

Scaffolding (`mkdir`, `printf`, `&&`) is ours. The Git commands come from [git-rebase](https://git-scm.com/docs/git-rebase) and [git-init](https://git-scm.com/docs/git-init). The two files differ, so no conflict is expected.

- The first `git log --oneline` shows `topic` branching from the old `main` commit.
- `git rebase main` replays "Add t on topic" on top of the new `main`. Expect the second log to show the same title with a **different short hash**: the commit is a new one (A'), not the old one moved. ([git-rebase](https://git-scm.com/docs/git-rebase))
- If you make `topic` and `main` edit the same line, rebase stops at the first problematic commit. Resolve, `git add`, then `git rebase --continue`. Use `--abort` to go back. ([git-rebase](https://git-scm.com/docs/git-rebase))

Rewrite with a todo list, and force-push safely (**NEEDS YOUR APPROVAL**, because the push leaves your machine):

```sh
# once: a bare local folder acts as the remote (nothing leaves your machine)
git init --bare ../rebase-remote.git
git remote add origin ../rebase-remote.git
git push --set-upstream origin topic      # first push of topic: note its tip SHA now

git rebase -i HEAD~1
# in the editor, change a line's first word: pick -> reword | edit | squash | fixup | drop
git push --force-with-lease=topic:<expected-sha> origin topic
```

Not run by the content team — you will run and verify it in the lab.

What changed in this block (added 2026-12, fix): `topic` has only 3 commits in this repository, so `HEAD~5` would not exist. `HEAD~1` lists only the last commit, "Add t on topic", which exists only on `topic`. (An earlier draft used `HEAD~2`, which also listed "Add m on main". `main` shares that commit, so rewriting it would break this lesson's own rule to rewrite only commits nobody else has, and could change what Part 6's `git cherry-pick -x topic` brings over. Fixed 2026-12.) There is no `origin` in `rebase-practice` yet, so the first three lines make a bare local one with commands from [git-init](https://git-scm.com/docs/git-init) and [git-remote](https://git-scm.com/docs/git-remote). We push and force-push `topic`, the branch you rebased, never `main`. Using a local folder path as the remote URL is one of the items the brief did not verify (section 10), so confirm it in the lab.

The `rebase -i` line and the todo words are from [git-rebase](https://git-scm.com/docs/git-rebase). The last push uses the page's `--force-with-lease=<refname>:<expect>` form; the branch `topic`, the remote `origin` and the placeholder SHA are filled in by the content team, and the page gives no complete command line. Replace `<expected-sha>` with the full SHA that the remote `topic` had when you pushed it (copy it before you rebase). To read it, run `git rev-parse origin/topic` right after the first push. `origin/topic` is your remote-tracking branch for `topic` (see 3.9), and `git rev-parse` prints the SHA a name points to. (This is the same command as lab Step 23. The brief in resources.md has no fact for `git rev-parse` yet, so this use is the content team's scaffolding, not a sourced claim. Confirm the output in the lab; the page to check is [git-rev-parse](https://git-scm.com/docs/git-rev-parse).) The push fails if the remote ref is anything else. ([git-push](https://git-scm.com/docs/git-push)) Both pushes need your approval. Never do this on a branch others have based work on.

### Part 6 — stash, cherry-pick, tag and bisect (added 2026-11, deepening) (learning prototype)

Continue in `rebase-practice`. All of this stays on your machine.

```sh
# stash: set work aside, then bring it back
printf "wip\n" > scratch.txt
git stash push -u -m "wip: scratch"
git stash list
git stash pop

# cherry-pick: copy one commit onto another branch
git switch main
git cherry-pick -x topic

# tag a release, annotated
git tag -a v0.1.0 -m "First release"
git tag -l

# bisect with a script that exits 0 (good) or 1 (bad)
printf 'grep -q one a.txt\n' > ../check.sh   # outside the repo, so checkouts never touch it
git log --oneline                          # pick a <good-commit> from here
printf "broken\n" > a.txt && git commit -am "Break a.txt"
git bisect start HEAD <good-commit> --
git bisect run sh ../check.sh
git bisect reset
```

Not run by the content team — you will run and verify it in the lab.

Stash, cherry-pick and tag lines come from [git-stash](https://git-scm.com/docs/git-stash), [git-cherry-pick](https://git-scm.com/docs/git-cherry-pick) and [git-tag](https://git-scm.com/docs/git-tag). The bisect lines follow the page's `git bisect start HEAD v1.2 --`, `git bisect run make`, `git bisect reset` ([git-bisect](https://git-scm.com/docs/git-bisect)). We changed `make` to `sh ../check.sh`; the script, its location one folder up (our advice, so that bisect's checkouts cannot change or remove it, and it matches lab Step 26) and the `<good-commit>` placeholder are ours. The scaffold line `git commit -am "Break a.txt"` (ours) overwrites `a.txt` with text that has no "one", so `check.sh` exits non-zero there and bisect reports that commit as the first bad one. Without it, `HEAD` would be good and bisect would have nothing to find. (`-am` is our shorthand; the brief did not source it, so confirm in the lab. Pick `<good-commit>` as an older commit where `a.txt` still holds "one".)

- `-u` makes the stash include `scratch.txt`, which is untracked. Without it the file stays in your folder. `pop` applies the entry and removes it. On a conflict the entry stays, and you must `git stash drop` yourself. ([git-stash](https://git-scm.com/docs/git-stash))
- `-x` adds "(cherry picked from commit ...)" to the new commit. It needs a clean working tree. ([git-cherry-pick](https://git-scm.com/docs/git-cherry-pick))
- `-a` with `-m` makes an annotated tag with a message. `git tag -l` lists. Push it explicitly with `git push --tags` (NEEDS YOUR APPROVAL). ([git-tag](https://git-scm.com/docs/git-tag), [git-push](https://git-scm.com/docs/git-push))
- The script must exit 0 for good and 1 to 127 (not 125) for bad. A crash with code 128 or more aborts the bisect. ([git-bisect](https://git-scm.com/docs/git-bisect))
- `git bisect reset` returns you to the original `HEAD`. Always run it.

**Merge the PR from Part 4 (NEEDS YOUR APPROVAL).** First `cd` into the Part 4 clone (not `rebase-practice`) and switch to `clarify-questions` (`git switch clarify-questions`). With no argument, `gh pr merge` picks the PR for the *current branch*, so it only finds the PR from there.

```sh
gh pr merge --squash --delete-branch
```

Not run by the content team — you will run and verify it in the lab.

This uses flags listed on [gh pr merge](https://cli.github.com/manual/gh_pr_merge). With no argument it picks the PR for the current branch. `--squash` needs the repo to allow squash merging. `--delete-branch` deletes the branch locally and remotely.

---

## 6. Real-world use

The commands stay the same in a production team. What changes is the discipline around them.

**How a change normally travels**

- Nobody commits straight to `main`. Each change is made on its own branch, so production code is not affected until the change is accepted. ([about-git](https://docs.github.com/en/get-started/using-git/about-git))
- The branch is pushed and a pull request is opened against `main` as the base. ([creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request))
- The author asks for review. `gh pr create` has flags for this: `--reviewer`, `--assignee` (for example `@me`), `--label`, `--milestone` and `--project`. ([creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request))
- Unfinished work is opened as a draft pull request. ([creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request))

**Working on someone else's repository**

To open a pull request in a public repository, you must have write access to "the head or the source branch". For organization-owned repositories, you must instead be a member of the organization. If you want a new branch for your pull request but lack write permission to the repository, you can **fork** it first: you make your own copy of the repository on GitHub and work there. ([creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request))

**Pull request habits (sourced; see the lifecycle below)**

- Keep each pull request small, with one purpose: "Small, focused pull requests are easier to review and safer to merge." ([helping others review](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/getting-started/helping-others-review-your-changes))
- Write a description that says *why* the change is needed, not only what changed. ([helping others review](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/getting-started/helping-others-review-your-changes))

**Security**

- Never commit secrets such as API keys. Topic 1.6 covers secrets. (Content team's advice.)
- Add a `.gitignore` file that lists `.venv` (from topic 1.1) and `.env`, so Git leaves them out. (Content team's advice.) In `.gitignore`, a line starting with `#` is a comment, a blank line matches nothing, a trailing `/` matches only directories, and patterns match relative to the `.gitignore` file's location. So the lines `.venv/` and `.env` work. ([gitignore](https://git-scm.com/docs/gitignore)) `git add` will not add ignored files by default. ([git-add](https://git-scm.com/docs/git-add))
- Know where your GitHub token is stored. `gh auth login` puts it in the system credential store, and falls back to a plain text file. ([gh-auth-login](https://cli.github.com/manual/gh_auth_login))

**Automation**

A pipeline has no browser to log in with. For that, `gh auth login --with-token` reads a token from standard input, and `GH_TOKEN` is the documented environment variable for fine-grained tokens. ([gh-auth-login](https://cli.github.com/manual/gh_auth_login)) You will need this in 13.2 and later, where a pipeline, and then an agent, works with the repository. In 13.5 an agent opens a pull request and a person approves it. The pull request is the approval gate.

**Fixing production**

When a bad change has reached a shared branch, teams use `git revert`, because it records a new commit and keeps history. ([git-revert](https://git-scm.com/docs/git-revert)) Topic 13.7 builds on this idea when you roll back a bad release.

**A production PR lifecycle (added 2026-11, deepening)**

1. Branch with a short descriptive name. Commit often; each commit is one isolated, complete change. ([GitHub flow](https://docs.github.com/en/get-started/using-github/github-flow))
2. Review your own diff, confirm tests ran, then open the PR. The description says why, what changed and where to focus. ([helping others review](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/getting-started/helping-others-review-your-changes))
3. CODEOWNERS requests the right reviewers automatically (not on drafts). "Require review from Code Owners" can make that approval mandatory. ([about-code-owners](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners))
4. A reviewer comments, approves or requests changes. Authors cannot approve their own PR. ([reviewing a PR](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/reviewing-proposed-changes-in-a-pull-request))
5. Merge with the method the repo allows, then delete the branch. `gh pr merge --auto` merges once required conditions are met. `--admin` skips unmet requirements, so treat it as an exception. ([gh pr merge](https://cli.github.com/manual/gh_pr_merge))
6. Tag releases with annotated tags and push them explicitly. Use SemVer for libraries. Treating a prompt or model-version change in an agent service as release-worthy is the content team's judgement. ([git-tag](https://git-scm.com/docs/git-tag), [semver.org](https://semver.org/))

Review advice (content team, not from the docs): check the diff against the PR's stated purpose first, then edge cases; phrase suggestions as questions; approve only what you have read.

**Backports and bug hunts.** Teams use `git cherry-pick -x` to copy a fix onto a release branch, and `git bisect run` with a small test script to find the commit that broke something. ([git-cherry-pick](https://git-scm.com/docs/git-cherry-pick), [git-bisect](https://git-scm.com/docs/git-bisect))

**Secrets in a real incident.** Rotate first. History rewrite is cleanup, not remediation, because forks, clones and caches can keep the data (content team's summary of the page's residual-copy list). Turn on push protection so it does not happen. ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository), [push protection](https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Git cannot resolve a conflict for you.** When both sides changed the same area, it "cannot randomly pick one side". A person must decide. ([git-merge](https://git-scm.com/docs/git-merge))
- **Git does not check your resolution.** It accepts whatever you stage. A file that still contains markers, or the wrong text, can be committed. (This follows from the resolve steps, which only ask you to edit, add and commit. ([resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line)))
- **`git reset --hard` destroys work.** It overwrites files to match the commit and may overwrite untracked files. ([git-reset](https://git-scm.com/docs/git-reset))
- **The reflog is local and temporary.** It records updates made on your machine only. Entries expire: `gc.reflogExpire` defaults to 90 days, and `gc.reflogExpireUnreachable` to 30 days. Commits left behind by a reset fall under the shorter limit, so they are pruned sooner. ([git-reflog](https://git-scm.com/docs/git-reflog))
- **`git revert` needs a clean working tree**, and reverting a merge commit needs the extra `-m parent-number` option. ([git-revert](https://git-scm.com/docs/git-revert))
- **A pull request needs GitHub and write access to "the head or the source branch"** (organization repositories: membership). Without write permission you can fork first. It is not part of Git. ([creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request))

**Alternatives and trade-offs**

| Choice | Option A | Option B | Trade-off |
|---|---|---|---|
| Undo a commit | `git revert`: new commit, history kept. ([git-revert](https://git-scm.com/docs/git-revert)) | `git reset`: moves back to an earlier commit. ([git-reset](https://git-scm.com/docs/git-reset)) | Revert leaves the mistake visible in history but is safe for shared branches. Reset gives a tidier history but should stay on commits that only you have. (The "safe for shared" judgement is the content team's.) |
| Tidy several commits | `git reset --soft HEAD~5; git commit` combines the last 5 commits into one. ([git-reset](https://git-scm.com/docs/git-reset)) | Leave them as they are. | One clear commit, against losing the step-by-step record. Only for commits not yet shared (content team's advice). |
| Merge style | Fast-forward: no merge commit. ([git-merge](https://git-scm.com/docs/git-merge)) | `--no-ff`: always a merge commit. ([git-merge](https://git-scm.com/docs/git-merge)) | A straight line of history, against a visible record that a branch was merged. |
| Conflict display | Default markers: two sides. | `merge.conflictStyle` set to `diff3` (or `zdiff3`): adds a `\|\|\|\|\|\|\|` section with the original text. ([git-merge](https://git-scm.com/docs/git-merge)) | More to read, but you can see what both sides started from. |
| Open a PR | Web page. | `gh pr create`. ([creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request)) | The web needs no install. The CLI can be scripted, which later topics rely on. |

**More limits and trade-offs (added 2026-11, deepening)**

- **Rebase rewrites commits.** It makes new SHAs, so it is wrong for a branch others have based work on. The page says it forces downstream users to "manually fix their history". ([git-rebase](https://git-scm.com/docs/git-rebase))
- **Squash loses intermediate commits**, and on long-running branches later PRs can conflict with squashed commits. Rebase and merge always creates new SHAs and drops commits that were empty to begin with. ([about-pull-request-merges](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges))
- **A PR can show `merged` without your rules being met** if its commits reach the base some other way. Do not treat the label as proof a review happened. ([about-pull-request-merges](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges))
- **`--force-with-lease` is not magic.** The bare forms are called experimental on the git-push page. `--force` turns off every safety check. ([git-push](https://git-scm.com/docs/git-push))
- **Stash can lose work.** Untracked and ignored files are skipped unless you add `-u` or `-a`; cleared entries "may be impossible to recover". ([git-stash](https://git-scm.com/docs/git-stash))
- **A history purge is not complete.** Clones, forks, cached views and PRs may keep the data. ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository))
- **Push protection depends on settings.** Repository-level push protection is off by default and "Requires GitHub Secret Protection to be enabled". Availability or cost of that product on a personal private repository was not verified. By default, anyone with write access can bypass it with a stated reason; delegated bypass can restrict this. AI-detected secrets are not covered on the REST API or the GitHub MCP server. ([about push protection](https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection))
- **"Request changes" is only advice** unless a ruleset or branch protection requires reviews. ([reviewing a PR](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/reviewing-proposed-changes-in-a-pull-request))
- **CODEOWNERS does not support** `!` negation, `[ ]` ranges or the `\#` escape, and a file over 3 MB is not loaded. ([about-code-owners](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners))
- **Trunk-based versus feature branches** is a team choice. For a small team with CI, short-lived branches merged within a day or two match both GitHub flow and trunk-based advice (content team's judgement).
- **Not covered because the sources were not opened:** the merge queue, required-checks and ruleset pages, an install route for `git-filter-repo`, secret-scanning tools, `git filter-branch` and BFG.

**When not to use it**

- **Do not use `git reset --hard` on a shared branch**, and do not use it at all without a backup branch first. (Content team's advice; the overwrite behaviour is from [git-reset](https://git-scm.com/docs/git-reset).)
- **Do not put secrets in Git**, even in a private repository. Use environment variables, as in topic 1.6. (Content team's advice.)
- **Do not push or open a pull request without the owner's approval.** In this workspace that owner is you.
- **A pull request is not needed for throwaway practice.** Parts 1 to 3 above are complete without one.

---

## 8. Common mistakes

**1. Editing, committing, and wondering why nothing was saved**

- *How to spot it:* you ran `git commit` but your change is not in the commit.
- *How to fix it:* saving takes two steps. Run `git add` to stage the change, then `git commit`. ([about-git](https://docs.github.com/en/get-started/using-git/about-git))

**2. Committing a file that still contains conflict markers**

- *How to spot it:* lines starting with `<<<<<<<`, `=======` or `>>>>>>>` are in a committed file, and the program breaks.
- *How to fix it:* open the file, choose the text and delete all three markers. Then `git add` and `git commit` again. ([resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line))

**3. Reading the markers the wrong way round**

- *How to spot it:* after resolving, the "other" side's text survived when you meant to keep yours.
- *How to fix it:* between `<<<<<<< HEAD` and `=======` are "the changes from the HEAD or base branch". Between `=======` and `>>>>>>> name` are the changes from the other branch. ([resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line)) When you run `git merge` on your own branch, `HEAD` is that branch, so the first block is your side. (That last step is the content team's reading, not the page's wording. Confirm it in the lab.)

**4. Starting a merge with unsaved work, then being unable to back out cleanly**

- *How to spot it:* you want to abort a merge, but your own uncommitted edits are mixed in.
- *How to fix it:* commit before `git merge`. The docs recommend committing or stashing; this lesson uses commit. Then `git merge --abort` can reconstruct the pre-merge state. ([git-merge](https://git-scm.com/docs/git-merge))

**5. Losing work with `git reset --hard`**

- *How to spot it:* files changed back, or commits vanished, straight after a reset.
- *How to fix it:* `--hard` overwrites files to match the commit. ([git-reset](https://git-scm.com/docs/git-reset)) Before you try it, make a backup branch with `git branch backup`. If commits are already gone, run `git reflog`, find the lost commit's hash, and run `git branch recovered <hash>`. (`git branch <name> <start-point>` creates a branch at that commit without switching to it. ([git-branch](https://git-scm.com/docs/git-branch)) `git reflog show` is an alias for `git log -g --abbrev-commit --pretty=oneline`. ([git-reflog](https://git-scm.com/docs/git-reflog)) The backup and recovery plan is the content team's advice. The reflog page supports only the `HEAD@{n}` meaning, the alias and the expiry facts.) Uncommitted edits that `--hard` overwrote were never in a commit, so do not expect the reflog to hold them.

**6. Using `git reset` on commits other people already have**

- *How to spot it:* you want to remove a commit that has been pushed or shared.
- *How to fix it:* use `git revert <commit>`. It records a new commit that undoes the change and keeps history. ([git-revert](https://git-scm.com/docs/git-revert)) (Choosing revert for shared work is the content team's advice.)

**7. `git revert` fails on a merge commit**

- *How to spot it:* the commit you are reverting is a merge, and the revert is refused.
- *How to fix it:* a merge commit has more than one parent, so you must say which side is the mainline: `-m parent-number` (`--mainline`), counting from 1. ([git-revert](https://git-scm.com/docs/git-revert))

**8. `git revert` refuses to start**

- *How to spot it:* you have uncommitted changes when you run it.
- *How to fix it:* revert needs a clean working tree. Commit your changes or restore them first. ([git-revert](https://git-scm.com/docs/git-revert))

**9. `git switch` refuses to change branch**

- *How to spot it:* the switch is aborted.
- *How to fix it:* this is protection, not a fault. The switch would lose local changes. Commit them first. `--discard-changes` and `--merge` exist, but `--discard-changes` throws your edits away. ([git-switch](https://git-scm.com/docs/git-switch))

**10. A first branch called `master` when everything else says `main`**

- *How to spot it:* commands that name `main` fail in a new repository.
- *How to fix it:* use `git init -b main`, or set `git config --global init.defaultBranch main` once. ([git-init](https://git-scm.com/docs/git-init))

**11. Trying to open a pull request from a branch into itself, or with nothing pushed**

- *How to spot it:* GitHub offers no "Compare & pull request" button, or `gh pr create` fails.
- *How to fix it:* a pull request needs two different branches, and you need write access to "the head or the source branch" (or fork the repository if you lack write permission). Push your topic branch, then set base to `main` and compare to your branch. ([creating-a-pr](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request))

**12. A "deleted by us" conflict**

- *How to spot it:* `git status` shows "deleted by us". One branch deleted a file that the other branch edited.
- *How to fix it:* decide whether the file should exist. Keep it with `git add README.md`, or delete it with `git rm README.md`. Then commit. ([resolving-conflicts](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line))

**13. Committing `.venv`, `.env` or a secret**

- *How to spot it:* `git status` lists `.venv` files or `.env` before a commit, or a key appears in a pushed file.
- *How to fix it:* add `.venv` and `.env` to `.gitignore` before the first commit. Treat any secret that was pushed as leaked, and see topic 1.6. (Content team's advice, not from the docs.)

**Added 2026-11 (deepening)**

**14. A push is rejected as non-fast-forward**

- *How to spot it:* `git push` is refused. The remote has commits you do not have. The page's explanation: the destination must be an ancestor of the source commit. ([git-push](https://git-scm.com/docs/git-push))
- *How to fix it:* `git fetch`, look with `git log HEAD..origin/main`, then merge or rebase, then push. Do not reach for `--force`.

**15. Force-pushing with bare `--force`**

- *How to spot it:* a teammate says their commits vanished from the remote.
- *How to fix it:* `--force` "can cause the remote repository to lose commits". Use `--force-with-lease=<ref>:<sha>`. Recover lost commits from a clone or the reflog of whoever had them. ([git-push](https://git-scm.com/docs/git-push))

**16. Rebasing a branch others have built on**

- *How to spot it:* teammates report conflicts with commits that look identical to ones they have.
- *How to fix it:* downstream users run `git rebase --onto <new-base> <old-tip>`, taking the old tip from the reflog (`subsystem@{1}` in the page). Next time, rebase only commits nobody else has based work on. ([git-rebase](https://git-scm.com/docs/git-rebase))

**17. Trusting `git pull` without knowing its mode**

- *How to spot it:* a pull creates a merge commit, or fails, and you did not expect it.
- *How to fix it:* per the page, a plain `git pull` with no `--rebase` flag or config acts as `--ff-only` and fails on diverged history. Behaviour has differed across Git versions and machines (content team's reason), so pass `--ff-only`, `--rebase` or `--no-rebase`, or set `pull.rebase`. ([git-pull](https://git-scm.com/docs/git-pull))

**18. Reading stale ahead/behind numbers**

- *How to spot it:* `git branch -vv` says you are up to date, but the remote has moved.
- *How to fix it:* the numbers are only since the last fetch. Run `git fetch --all; git branch -vv`. ([Pro Git](https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches))

**19. Stash that "lost" a file, or a stash pop that vanished**

- *How to spot it:* an untracked file is still in your folder after `git stash`, or a conflicted `pop` left the entry in `git stash list`.
- *How to fix it:* add `-u` (or `-a` for ignored files too). After a conflicted `pop`, resolve by hand, then `git stash drop`. ([git-stash](https://git-scm.com/docs/git-stash))

**20. Commits made on a detached HEAD disappear**

- *How to spot it:* after `git switch` away, your new commits are not on any branch.
- *How to fix it:* `git reflog -2 HEAD` (or `git log -g -2 HEAD`) finds the commit; `git switch -c <name> <sha>` or `git branch <name> <sha>` keeps it. Next time run `git switch -c <name>` before committing. ([git-checkout](https://git-scm.com/docs/git-checkout))

**21. A bisect script that aborts the run**

- *How to spot it:* `git bisect run` stops with an error instead of a first bad commit.
- *How to fix it:* exit codes of 128 or more (and 255) abort the run. Make the script exit 0, 1, or 125 for "cannot test". ([git-bisect](https://git-scm.com/docs/git-bisect))

**22. Moving a published tag**

- *How to spot it:* you retagged, but others still have the old tag.
- *How to fix it:* Git does not change tags behind users' backs. Use a new tag name. ([git-tag](https://git-scm.com/docs/git-tag))

**23. Deleting a leaked secret in a new commit and calling it done**

- *How to spot it:* the key is gone from the latest file but present in older commits.
- *How to fix it:* revoke or rotate it first. Then, if needed, `git-filter-repo` and a force push, and tell collaborators to rebase, not merge. ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository))

**24. A CODEOWNERS file that silently does nothing**

- *How to spot it:* expected reviewers are not requested.
- *How to fix it:* check the location (`.github/`, root or `docs/`) on the base branch, pattern case, owners with write access, no unsupported syntax (`!`, `[ ]`, `\#`), and that the PR is not a draft. ([about-code-owners](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners))

**25. Squash-merging a long-running branch**

- *How to spot it:* later PRs conflict with changes that were already squashed.
- *How to fix it:* keep branches short-lived, or use a merge method that keeps the commits. ([about-pull-request-merges](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A change you typed into a file passes through several places before it appears in a pull request. Name each place in order, and the command that moves the change from one to the next. Which of those commands send something outside your machine?
2. You run `git merge branch-a` and Git reports a conflict. Why could Git not finish on its own? Describe what the file now contains, what each of the three markers means, and every step you take until the merge is recorded. What do you run if you want to give up instead?
3. You made a bad change. Explain which command you would use, and why, in each of these four cases: edited but not staged; staged; committed only on your machine; committed and already pushed. Then explain why `git reset --hard` is the risky one and what you would do before using it.

**Added 2026-11 (deepening)**

4. Your push is rejected. Explain why, then compare three ways forward: merge, rebase and force push. Say which one needs `--force-with-lease`, what that flag checks, and when you must never rebase.
5. A PR is approved. Explain what each of the three merge methods puts on `main`, which one loses the intermediate commits, and which command merges from the terminal.
6. A teammate pushed an API key in a commit last week. List what you do, in order, and explain why rewriting history alone is not enough.

---

## 10. Sources

All taken from this topic's `resources.md`.

- About Git (GitHub Docs) — https://docs.github.com/en/get-started/using-git/about-git
- Quickstart for repositories (GitHub Docs) — https://docs.github.com/en/repositories/creating-and-managing-repositories/quickstart-for-repositories
- Creating a pull request (GitHub Docs) — https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request
- Resolving a merge conflict using the command line (GitHub Docs) — https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line
- git-init — https://git-scm.com/docs/git-init
- git-switch — https://git-scm.com/docs/git-switch
- git-merge — https://git-scm.com/docs/git-merge
- git-revert — https://git-scm.com/docs/git-revert
- git-restore — https://git-scm.com/docs/git-restore
- git-reset — https://git-scm.com/docs/git-reset
- git-reflog — https://git-scm.com/docs/git-reflog
- gh auth login manual — https://cli.github.com/manual/gh_auth_login
- First-Time Git Setup (Pro Git) — https://git-scm.com/book/en/v2/Getting-Started-First-Time-Git-Setup
- git-config — https://git-scm.com/docs/git-config
- git-remote — https://git-scm.com/docs/git-remote
- git-branch — https://git-scm.com/docs/git-branch
- git-log — https://git-scm.com/docs/git-log
- git-add — https://git-scm.com/docs/git-add
- gitignore — https://git-scm.com/docs/gitignore
- git (the `-C` option) — https://git-scm.com/docs/git
- Git install pages — https://git-scm.com/install/mac , https://git-scm.com/install/windows , https://git-scm.com/install/linux
- GitHub CLI installation — https://github.com/cli/cli#installation and https://github.com/cli/cli/blob/trunk/docs/install_linux.md
- (added 2026-11, deepening) About pull request merges — https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges
- gh pr merge manual — https://cli.github.com/manual/gh_pr_merge
- git-rebase — https://git-scm.com/docs/git-rebase
- git-push — https://git-scm.com/docs/git-push
- git-fetch — https://git-scm.com/docs/git-fetch
- git-pull — https://git-scm.com/docs/git-pull
- git-stash — https://git-scm.com/docs/git-stash
- git-cherry-pick — https://git-scm.com/docs/git-cherry-pick
- git-tag — https://git-scm.com/docs/git-tag
- git-bisect — https://git-scm.com/docs/git-bisect
- git-checkout — https://git-scm.com/docs/git-checkout
- Pro Git: Remote branches — https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches
- Pro Git: Git Objects — https://git-scm.com/book/en/v2/Git-Internals-Git-Objects
- Pro Git: Git References — https://git-scm.com/book/en/v2/Git-Internals-Git-References
- Removing sensitive data from a repository — https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
- About push protection — https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection
- About secret scanning — https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning
- About code owners — https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners
- Reviewing proposed changes in a pull request — https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/reviewing-proposed-changes-in-a-pull-request
- GitHub flow — https://docs.github.com/en/get-started/using-github/github-flow
- Helping others review your changes — https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/getting-started/helping-others-review-your-changes
- Trunk-based development (community advocacy site) — https://trunkbaseddevelopment.com/
- Conventional Commits 1.0.0 — https://www.conventionalcommits.org/en/v1.0.0/
- Semantic Versioning 2.0.0 — https://semver.org/

The brief notes that these pages were read through a tool that returns a processed summary, not raw text.

**Versions recorded in the brief (install pages checked 2026-11-26):** Git 2.56.1 is shown as the latest version on the Git install pages. No current version of the GitHub CLI was confirmed.

**Not verified in the brief — check in the lab before relying on it**

- None of the example code has been run.
- The GitHub CLI macOS (Homebrew) and Windows (WinGet) install commands, and its current version.
- The `user.name` and `user.email` entries on the git-config manual page itself. The commands come from the Pro Git setup page.
- Using a local folder path as the URL in `git remote add`, and copying a repository from a remote (`git clone`).
- What `gh repo create ... --clone` leaves on your machine for a new, empty repository.
- The exact text `git merge` prints when it hits a conflict.
- Branch protection and rulesets "required checks" pages, and the merge queue. (Merge methods and `gh pr merge` are now covered in section 3.10.)
- Precise definitions of `HEAD~N` and "untracked". The readings in section 3.2 are the content team's wording. The brief supports only this: `git reset --soft HEAD~5` followed by `git commit` combines the last 5 commits into one. (`HEAD`, stash and `--set-upstream` are now sourced in sections 3.13, 3.11 and 3.9.)
- (added 2026-11, deepening) What an unset `pull.rebase` does on older Git versions (the git-pull page says a plain pull acts as `--ff-only`, but does not state a `pull.rebase` default); the literal `[rejected] ... (non-fast-forward)` text and Git's "divergent branches" hint; the tag object definition; whether a plain `git push` sends tags; the `branch.<name>.merge` config entry; install route for `git-filter-repo`; secret-scanning tools; `git filter-branch` and BFG. The PR pages were read through summaries, so their quotes are as returned by the tool.
- The release date of Git 2.56.1.
- A step-by-step reflog recovery walkthrough. The recovery steps in section 8 are the content team's advice.
