# Resource brief: 13.1 Git and pull requests

Outcome: create a repository, work on a branch, open a pull request, resolve a conflict and undo a bad change. Prerequisite: 1.1. JD: R4. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed summary, not raw text. Quotes below are as returned by the tool.

Content-team note for this topic (from TOPICS.md): 13.1 involves pushing. The learner approves before anything is pushed, posted or published. Offer a local-only route (a bare local repo as "remote") for learners with no GitHub account.

## 1. Key facts

1. Git is a distributed version control system. "Every developer has a full copy of the project and project history", so Git does not need a constant connection to a central server. https://docs.github.com/en/get-started/using-git/about-git
2. A commit is a snapshot of the project at a moment in time. Saving takes two steps: `git add` stages changes, `git commit` records the staged changes. https://docs.github.com/en/get-started/using-git/about-git
3. Branches are "multiple lines of development". Developers use them to propose changes without affecting production code. `git merge` combines branches. https://docs.github.com/en/get-started/using-git/about-git
4. `git init` creates an empty repository: a `.git` directory with subdirectories `objects`, `refs/heads`, `refs/tags`, plus template files. An initial branch with no commits is created. https://git-scm.com/docs/git-init
5. Default initial branch name is currently `master`, and will change to `main` in Git 3.0. Override with `git init -b main` (or `--initial-branch=main`) or `git config --global init.defaultBranch main`. `-b` beats `init.defaultBranch`. https://git-scm.com/docs/git-init
6. `git switch -c <new-branch>` (`--create`) creates a branch and switches to it. It is the "transactional equivalent" of `git branch <new-branch>` then `git switch <new-branch>`. `git switch -` returns to the previous branch. https://git-scm.com/docs/git-switch
7. `git switch` is aborted if it would lose local changes, unless `--discard-changes` or `--merge` is given. https://git-scm.com/docs/git-switch
8. Creating a repo on GitHub: web "New repository", or CLI `gh repo create project-name --public` (also `--private`, `--internal`, `--clone`). To push the current branch the page uses `git push --set-upstream origin HEAD`. https://docs.github.com/en/repositories/creating-and-managing-repositories/quickstart-for-repositories
9. `git push` sends your local commits on a branch to the remote repository. https://docs.github.com/en/get-started/using-git/about-git
10. A pull request (PR) proposes and discusses changes. Base = "the branch where your changes will be merged". Compare = "your topic branch containing the changes". A PR needs two different branches. https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request
11. Web steps: pick the branch, click "Compare & pull request", set base and compare, enter title and description, click "Create Pull Request" or choose "Create Draft Pull Request". https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request
12. CLI: `gh pr create`. Flags: `--base`/`-B` (merge target), `--head`/`-H` (branch with commits), `--title`, `--body`, `--draft`, `--assignee`/`-a` (`@me`), `--label`, `--milestone`, `--project`, `--reviewer`, `--web`. https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request
13. "To open a pull request in a public repository, you must have write access to the head or the source branch" (for organization-owned repositories, you must instead be a member of the organization that owns the repository). If you want a new branch for your PR but lack write permission to the repository, you can fork the repository first. https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request
14. A conflict happens when both sides changed the same area; Git "cannot randomly pick one side". Non-overlapping changes merge cleanly. https://git-scm.com/docs/git-merge
15. Conflict markers: `<<<<<<<` starts, `=======` splits, `>>>>>>>` ends. The page says: "The changes from the HEAD or base branch appear after `<<<<<<< HEAD`, followed by `=======`, then the changes from the other branch and `>>>>>>> BRANCH-NAME`." (The page does not say "current branch". Reading HEAD as "the branch you are on" is the content team's reading, not this page's wording; see section 7.) https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line
16. Resolve steps: `git status` (file shows "both modified"), edit the file, keep one side, the other or write new text, delete all three markers, `git add .`, then `git commit -m "..."`. https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line
17. Delete-vs-edit conflict: `git status` shows "deleted by us". Keep the file with `git add README.md`, or delete with `git rm README.md`, then commit. https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line
18. Back out of a conflicted merge: `git merge --abort` tries to reconstruct the pre-merge state. Docs recommend committing or stashing before `git merge`. `git merge --continue` concludes after you `git add` resolved files. `git ls-files -u` shows conflict stages. https://git-scm.com/docs/git-merge
19. `merge.conflictStyle` can be `diff3` (adds a `|||||||` section with the original text) or `zdiff3`. https://git-scm.com/docs/git-merge
20. Fast-forward merge: when the current branch is an ancestor of the named commit, HEAD just moves, with no merge commit. `--no-ff` suppresses this. https://git-scm.com/docs/git-merge
21. `git revert <commit>` records new commits that undo the changes of existing commits, so history is kept. It needs a clean working tree. `-n`/`--no-commit` applies the undo without committing. `--no-edit` skips the message editor. https://git-scm.com/docs/git-revert
22. Reverting a merge commit needs `-m parent-number` (`--mainline`), starting at 1, to say which side is the mainline. https://git-scm.com/docs/git-revert
23. `git restore <path>` restores working-tree files from the index. `--source=<tree>`/`-s` restores from a commit, branch or tag. `--staged`/`-S` restores the index only (unstage: `git restore --staged hello.c`). `--worktree`/`-W` restores the working tree. With `--staged` the default source is `HEAD`. https://git-scm.com/docs/git-restore
24. `git reset` modes. `--soft`: leave working tree and index unchanged. `--mixed` (default): leave the working tree, reset the index so nothing is staged. `--hard`: overwrite files to match the commit, may overwrite untracked files, resets the index. https://git-scm.com/docs/git-reset
25. `git reset --soft HEAD~5; git commit` combines the last 5 commits into one. https://git-scm.com/docs/git-reset
26. Reflogs record when branch tips and other references were updated locally. `HEAD@{2}` means "where HEAD used to be two moves ago". The `HEAD` reflog records branch switching. `git reflog show` is an alias for `git log -g --abbrev-commit --pretty=oneline`. https://git-scm.com/docs/git-reflog
27. Reflog expiry: `gc.reflogExpire` defaults to 90 days, `gc.reflogExpireUnreachable` to 30 days. Commits left behind by a reset are therefore pruned sooner. https://git-scm.com/docs/git-reflog
28. `gh auth login` authenticates to a GitHub host. Default is browser login (`-w`/`--web`). Token goes into the system credential store, else a plain text file. `--with-token` reads a token from stdin (classic PAT scopes `repo`, `read:org`, `gist`). `-p`/`--git-protocol` is `ssh` or `https`. https://cli.github.com/manual/gh_auth_login
29. Identity: `git config --global user.name "John Doe"` and `git config --global user.email johndoe@example.com`; `--global` is needed only once per system user. Run without `--global` inside a project to override for that project only; the value is stored in that repo's `.git/config` and beats the global value. Every commit uses this information. https://git-scm.com/book/en/v2/Getting-Started-First-Time-Git-Setup
30. `git config` writes to the repository-local file (`.git/config`) by default (`--local` is the default); `--global` writes to `~/.gitconfig`; the last value read wins; one file changes per call. The git-config page excerpt read did not show the `user.name` entry itself; newer manuals document a `git config set` form, older Git accepts the form in fact 29. https://git-scm.com/docs/git-config
31. `git remote add <name> <URL>` adds a remote named `<name>` for the repository at `<URL>` (synopsis: `git remote add [-t <branch>] [-m <master>] [-f] [--[no-]tags] [--mirror=(fetch|push)] <name> <URL>`). Exit status 3 if the remote already exists. https://git-scm.com/docs/git-remote
32. `git init --bare` creates a bare repository ("If `GIT_DIR` environment is not set, it is set to the current working directory"). Synopsis ends with `[<directory>]`. `-b <branch-name>` sets the initial branch. https://git-scm.com/docs/git-init
33. `.gitignore` syntax: a blank line matches no files; a line starting with `#` is a comment; a trailing `/` makes the pattern match only directories; `*` matches anything except a slash; patterns match relative to the location of the `.gitignore` file. `git add` "will not add ignored files by default". https://git-scm.com/docs/gitignore and https://git-scm.com/docs/git-add
34. `git log --oneline` is "a shorthand for `--pretty=oneline --abbrev-commit` used together" (one line per commit: abbreviated hash and title). https://git-scm.com/docs/git-log
35. `git branch <branch-name> [<start-point>]` creates a branch pointing at the current `HEAD`, or at `<start-point>` (branch name, commit id or tag) if given; it does not switch to it. `-d` deletes a fully merged branch, `-D` is `--delete --force`. https://git-scm.com/docs/git-branch
36. `git -C <path>` runs git "as if git was started in `<path>` instead of the current working directory". https://git-scm.com/docs/git
37. `git add <pathspec>`: a leading directory name updates the index to match the current state of that directory as a whole (new, modified and removed files). The page does not name `git add .` itself; `.` is the current directory. https://git-scm.com/docs/git-add

### 1.A Merging a pull request: merge, squash, rebase (added 2026-11, deepening)

38. GitHub offers three PR merge methods. Merge commit: "all commits from the feature branch are added to the base branch in a merge commit" (uses `--no-ff`; preserves every commit and adds an explicit merge point). Squash and merge: the PR's commits are "squashed into a single commit" on the base branch (uses fast-forward merging); trade-off: "intermediate commits from the pull request are not preserved as separate commits on the base branch". Rebase and merge: "adds each commit from the pull request branch onto the base branch without creating a merge commit" (linear history). https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges
39. Rebase and merge differs from plain `git rebase`: it "Always updates the committer information and creates new commit SHAs", and it drops commits that were empty to begin with. Squash and merge and rebase and merge each require the repository to allow that method. https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges
40. Squash merging suits short-lived branches. On long-running branches, later PRs can conflict with already-squashed commits (page's warning). https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges
41. Indirect merge: a PR is marked `merged` if its head commits become reachable from the base branch outside that PR (another PR, a direct push), "even if branch protection rules" were not satisfied. https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges
42. `gh pr merge [<number> | <url> | <branch>] [flags]`. Flags: `-m/--merge`, `-s/--squash`, `-r/--rebase`, `--auto` (merge once required conditions are met), `--disable-auto`, `-d/--delete-branch` (local and remote), `--admin` (merge even if requirements are not met), `-t/--subject`, `-b/--body`, `-F/--body-file`, `-A/--author-email`, `--match-head-commit <SHA>` (merge only if the PR head matches that SHA). With no argument it selects the PR for the current branch. https://cli.github.com/manual/gh_pr_merge
43. The merge-queue feature is not mentioned on the about-pull-request-merges page (not covered here). https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges

### 1.B Fetch, pull, tracking branches, upstream (added 2026-11, deepening)

44. Remote-tracking branches are "references to the state of remote branches. They're local references that you can't move; Git moves them for you whenever you do any network communication". Names take the form `<remote>/<branch>` (e.g. `origin/master`). https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches
45. `git fetch <remote>` "fetches any data from it that you don't yet have, and updates your local database, moving your `origin/master` pointer". Fetch "will not modify your working directory at all". https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches
46. Default fetch refspec copies `refs/heads/*` on the remote into `refs/remotes/origin/*`. With no remote named, `origin` is used "unless there's an upstream branch configured for the current branch". Fetched ref names go to `.git/FETCH_HEAD`. `--all` fetches all remotes. `-p/--prune` removes "any remote-tracking references that no longer exist on the remote" before fetching. https://git-scm.com/docs/git-fetch
47. `git pull` = fetch then integrate: "First, `git pull` runs `git fetch` ... Then it integrates that branch into the current branch." Four modes: `--ff-only` ("fails if your local branch has diverged from the remote branch"), `--rebase` (runs `git rebase`), `--no-rebase` (runs `git merge`), `--squash` (runs `git merge --squash`). Config keys `pull.rebase`, `pull.squash`, `pull.ff`. Abort a conflicted pull with `git merge --abort` or `git rebase --abort`. https://git-scm.com/docs/git-pull
48. (Corrected 2026-12-01.) Defaults on the git-pull page, re-read. Under `--ff-only`: "Only update to the new history if there is no divergent local history. This is the default when no method for reconciling divergent histories is provided (via the `--rebase` flags)." The description also lists `git pull --ff-only` as "This is the default". Under `--rebase`, the "This is the default" sentence belongs to the value `true` (a bare `--rebase` means `--rebase=true`). So per this page a plain `git pull` with no `--rebase` flag or config acts as `--ff-only` and fails if your branch has diverged. The page does not state a default value for the `pull.rebase` config key and does not contain the "divergent branches" hint text. The page is not self-contradicting. Reason to still set `pull.rebase` (or pass a flag) explicitly is the content team's: behaviour of a plain `git pull` has differed across Git versions and machines (section 7). https://git-scm.com/docs/git-pull
49. Pro Git calls `git pull` "essentially a `git fetch` immediately followed by a `git merge` in most cases" (its qualifier). https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches
50. Tracking branch: checking out a local branch from a remote-tracking branch creates a "tracking branch"; the branch it tracks is the "upstream branch". On one, `git pull` knows which server to fetch from and which branch to merge. `@{upstream}` / `@{u}` names the upstream (`git merge @{u}`). https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches
51. Set or change upstream on an existing branch: `git branch -u origin/serverfix` (or `--set-upstream-to`), which prints `Branch serverfix set up to track remote branch serverfix from origin.` `git checkout --track origin/serverfix` creates and tracks; `git checkout serverfix` does so if the name matches exactly one remote. https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches
52. `git branch -vv` lists each branch's upstream and ahead/behind counts, for example `[origin/iss53: ahead 2]`. Numbers are "only since the last time you fetched"; run `git fetch --all; git branch -vv` for current numbers. https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches
53. `git push -u` / `--set-upstream`: "For every branch that is up to date or successfully pushed, add upstream (tracking) reference, used by argument-less git-pull and other commands." https://git-scm.com/docs/git-push
54. `push.default` (what bare `git push` does): `simple` (default since Git 2.0; "push the current branch with the same name on the remote"), `current`, `upstream`, `nothing`, `matching` (old default), `tracking` (deprecated synonym for `upstream`). https://git-scm.com/docs/git-push
55. `git push origin --delete serverfix` removes a remote branch (same as pushing a refspec with a leading colon). The server "will generally keep the data there for a while until a garbage collection runs", so an accidental delete is often recoverable. https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches and https://git-scm.com/docs/git-push
56. Rejected push: "only fast-forward updates are allowed, which means the destination must be an ancestor of the source commit." The page does not print the literal `[rejected] ... (non-fast-forward)` line. https://git-scm.com/docs/git-push

### 1.C Rebase and force-with-lease (added 2026-11, deepening)

57. `git rebase` = "Reapply commits on top of another base tip". It lists commits on your branch not in `<upstream>`, checks out `<upstream>` detached, replays each commit "similar to running `git cherry-pick`", then points the branch at the final commit. Result: new commits (A', B', C'). https://git-scm.com/docs/git-rebase
58. On conflict, rebase "will stop at the first problematic commit and leave conflict markers". Then: `git rebase --continue` (after resolving), `--skip` (skip current patch), `--abort` ("reset HEAD to the original branch"), `--quit` (abort but HEAD not reset). https://git-scm.com/docs/git-rebase
59. `--onto <newbase>`: starting point for new commits. `git rebase --onto master next topic` moves `topic` from `next` onto `master`. https://git-scm.com/docs/git-rebase
60. Interactive rebase `git rebase -i HEAD~5` todo commands: `pick` (keep), `reword` (edit message), `edit` (stop to amend), `squash` (combine, concatenate messages), `fixup` (combine, drop message), `drop` (remove commit; or delete the line). Do not edit the commit names on the lines. `--exec "make test"` runs a command after each commit. https://git-scm.com/docs/git-rebase
61. `--autosquash` squashes commits whose messages start with `squash! `, `fixup! ` or `amend! `; create them with `git commit --fixup=<commit>`; config `rebase.autoSquash`. `--update-refs` force-updates other branches pointing at rebased commits (config `rebase.updateRefs`). https://git-scm.com/docs/git-rebase
62. Warning: "Rebasing (or any other form of rewriting) a branch that others have based work on is a bad idea: anyone downstream of it is forced to manually fix their history." Recovery for downstream: `git rebase --onto subsystem subsystem@{1}` (old tip from reflog). In that hard case "a commit that was removed via `git rebase --interactive` will be resurrected". https://git-scm.com/docs/git-rebase
63. After a rebase of an already-pushed branch, a plain push is refused (not a fast-forward). `--force` "disables that check, the other safety checks in PUSH RULES below, and the checks in `--force-with-lease`. It can cause the remote repository to lose commits". https://git-scm.com/docs/git-push
64. `--force-with-lease` overrides the restriction only "if the current value of the remote ref is the expected value. `git push` fails otherwise." Bare form compares against your remote-tracking branch. `--force-with-lease=<refname>:<expect>` names the expected value (empty `<expect>` means the ref must not exist). Page states forms other than the explicit `:<expect>` form "are still experimental and their semantics may change". https://git-scm.com/docs/git-push
65. `--force-if-includes` forces only "if the tip of the remote-tracking ref has been integrated locally"; it is a no-op without `--force-with-lease` or with the explicit `:<expect>` form; config `push.useForceIfIncludes`. https://git-scm.com/docs/git-push

### 1.D Stash (added 2026-11, deepening)

66. `git stash` "record[s] the current state of the working directory and the index" and reverts the working directory to match `HEAD`. `git stash` with no arguments equals `git stash push`. https://git-scm.com/docs/git-stash
67. Subcommands: `push [-m <message>]`, `list` (`stash@{0}` is newest; format `stash@{0}: WIP on submit: 6ebd0e2... ...`), `show`, `pop` (apply and remove), `apply` (apply, keep), `drop`, `clear`, `branch <branchname> [<stash>]` (new branch from the original commit, applies, then drops). `save` is deprecated in favour of `push`. https://git-scm.com/docs/git-stash
68. Untracked and ignored files are not stashed by default. `-u/--include-untracked` adds untracked files; `-a/--all` adds ignored and untracked; `-k/--keep-index`, `-S/--staged`, `-p/--patch` are other selectors. `--index` on pop/apply tries to restore the index too. https://git-scm.com/docs/git-stash
69. If `pop` hits conflicts "it is not removed from the stash list. You need to resolve the conflicts by hand and call `git stash drop` manually afterwards." `apply`, `pop` and `branch` exit with status 1 on conflicts. `git stash clear` entries "may be impossible to recover". https://git-scm.com/docs/git-stash

### 1.E Cherry-pick, tags, semver, bisect (added 2026-11, deepening)

70. `git cherry-pick <commit>...` applies "the change each one introduces, recording a new commit for each"; needs a clean working tree. `-x` appends "(cherry picked from commit ...)" (only for conflict-free picks; useful between public branches such as a backport). `-n/--no-commit` applies without committing. `-m <parent-number>` is required to pick a merge (starting from 1). `--continue/--skip/--abort/--quit` control a stopped sequence. https://git-scm.com/docs/git-cherry-pick
71. Cherry-pick conflict state: `HEAD` stays at the last good commit, `CHERRY_PICK_HEAD` points at the difficult commit (unless `--no-commit`), conflicting files carry conflict markers. Ranges: `git cherry-pick ..master` applies commits that are ancestors of master but not of HEAD. https://git-scm.com/docs/git-cherry-pick
72. Tags: lightweight tag "is simply a name for an object"; annotated tags (`-a`, `-s`, `-u`) hold date, tagger, message and optional signature. "Annotated tags are meant for release while lightweight tags are meant for private or temporary object labels"; `git describe` ignores lightweight tags by default. `-m` implies `-a`. `git tag <tagname> [<commit>]` defaults to `HEAD`. `-d` deletes, `-l`/no args lists. https://git-scm.com/docs/git-tag
73. Re-tagging a tag others have fetched: Git does not change tags behind users' backs; "The sane thing. Just admit you screwed up, and use a different name." https://git-scm.com/docs/git-tag
74. `git push --tags` pushes "All refs under `refs/tags`" in addition to listed refspecs. (The git-tag page does not say whether tags are pushed by default.) https://git-scm.com/docs/git-push and https://git-scm.com/docs/git-tag
75. Semantic Versioning 2.0.0: increment MAJOR "when you make incompatible API changes", MINOR "when you add functionality in a backward compatible manner", PATCH "when you make backward compatible bug fixes". `0.y.z` is initial development: "Anything MAY change at any time". Pre-release example: `1.0.0-alpha.1`. https://semver.org/
76. `git bisect` uses binary search to find the commit that introduced a bug: `git bisect start`, `git bisect bad`, `git bisect good <rev>`, repeat; output like `Bisecting: 675 revisions left to test after this (roughly 10 steps)`; ends printing the first bad commit; `git bisect reset` returns to the original HEAD. `old`/`new` can replace `good`/`bad` (cannot mix in one session). https://git-scm.com/docs/git-bisect
77. `git bisect run <cmd>`: exit 0 = good/old; 1 to 127 except 125 = bad/new; 125 = cannot test, skip; any other code aborts the bisect (including 128+ and `exit(-1)` which gives 255). Example: `git bisect start HEAD v1.2 --`, `git bisect run make`, `git bisect reset`. https://git-scm.com/docs/git-bisect

### 1.F Leaked secrets, push protection (added 2026-11, deepening)

78. First step for a leaked secret: "you need to revoke and/or rotate that secret". That may solve the problem without rewriting history. https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
79. History rewrite with `git-filter-repo` (page says version 2.47 or later because `--sensitive-data-removal` needs it): `git-filter-repo --sensitive-data-removal --invert-paths --path PATH-TO-YOUR-FILE-WITH-SENSITIVE-DATA` (delete a file from all history; use the git path, plus earlier paths if renamed) or `git-filter-repo --sensitive-data-removal --replace-text ../passwords.txt`. https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
80. Then `git push --force --mirror origin`. Pushes to `refs/pull/` fail because GitHub marks them read-only. Data can still live in clones and forks, in cached views via SHA-1, and in PRs that reference old commits; GitHub Support can dereference PRs, run garbage collection and remove cached views. https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
81. Collaborator risks: an old clone followed by `git pull` and `git push` can restore the data; collaborators must rebase, not merge ("One merge commit could reintroduce some or all of the tainted history"); merge or close open PRs first; all affected commit hashes change and commit and tag signatures are removed. https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
82. Push protection "blocks pushes that contain secrets" at push time (secret scanning alerts cover leaks after the fact). Bypass: by default "anyone with write access to the repository can bypass push protection by specifying a bypass reason": "It's used in tests" (closed alert), "It's a false positive" (closed alert), "I'll fix it later" (open alert). Delegated bypass (re-checked 2026-12-01): bypass can be restricted to designated actors, who can also approve other contributors' bypass requests; privileges are "Bypass privileges" or "Exemption from push protection". User-level push protection is enabled by default for public repositories. Repository-level push protection "Requires GitHub Secret Protection to be enabled", is disabled by default and must be enabled by an admin, org owner, security manager or enterprise owner. Covers command-line pushes, GitHub UI commits and file uploads. REST API requests are covered for partner, generic and custom patterns but not AI-detected secrets; the GitHub MCP server is covered for the same pattern types but only for public repositories, and not for AI-detected secrets. Push protection for AI-detected secrets (unstructured secrets such as passwords) is "in public preview and subject to change". Cost or availability of GitHub Secret Protection for a personal private repo: NOT verified. https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection
82a. Secret scanning alerts (added 2026-12-01): "When secret scanning detects a credential leak, GitHub generates an alert on your repository's" Security and quality tab "with details about the exposed credential". Partner secrets are reported directly to the provider (who can, for example, revoke the credential) and "aren't displayed in your repository alerts". Availability: public repositories, "runs automatically for free"; organization-owned private and internal repos need GitHub Secret Protection on GitHub Team or Enterprise Cloud; user-owned repos only on Enterprise Cloud with Enterprise Managed Users, or Enterprise Server with Secret Protection enabled. The page advises rotating the affected credential right away; removing the secret from history "is time-intensive and often unnecessary if you've already revoked the credential". The page did NOT say who is notified for repository alerts, nor how alerts are closed or which resolution reasons exist: not verified. https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning

### 1.G Reviewing, CODEOWNERS, workflow conventions (added 2026-11, deepening)

83. Review a PR: "Files changed" tab, line comments, "Start a review" (comments stay pending, visible only to you), mark files "Viewed", then "Review changes" with Comment (feedback only), Approve, or Request changes ("must be addressed before the pull request can be merged"). "Request changes" is "purely informational" unless a ruleset or branch protection requires PR reviews. "Pull request authors cannot approve their own pull requests." https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/reviewing-proposed-changes-in-a-pull-request
84. CODEOWNERS file lives in `.github/`, root or `docs/` (first found is used), on the PR's base branch. Syntax: pattern then `@username` or `@org/team-name`. "the last matching pattern takes the most precedence"; a pattern with no owner un-owns that path. Owners need explicit `write` access. Owners are auto-requested on PRs that touch their files, but not on drafts. "Require review from Code Owners" is a branch protection setting (rulesets are an alternative); approval from any one listed owner suffices. https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners
85. CODEOWNERS limits: 3 MB (over it "will not be loaded"); a line with invalid syntax is skipped; an owner who does not exist or lacks access is not assigned. gitignore features that do not work: `\#` escape, `!` negation, `[ ]` ranges. Paths are case sensitive. https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners
86. GitHub flow: "a lightweight, branch-based workflow": create a branch (short descriptive name, e.g. `increase-test-timeout`), make changes (commit and push often; ideally each commit is one isolated, complete change), open a PR (summary and the problem it solves; link issues; keyword links close the issue on merge; draft allowed), address review comments, merge, delete the branch. "Make a separate branch for each set of unrelated changes." https://docs.github.com/en/get-started/using-github/github-flow
87. GitHub's PR guidance: "Small, focused pull requests are easier to review and safer to merge." A description should explain why the change is needed, what changed, and where reviewers should focus. Self-review the diff first and confirm builds or tests ran. https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/getting-started/helping-others-review-your-changes
88. Trunk-based development: "developers collaborate on code in a single branch called 'trunk'" and resist long-lived development branches; short-lived branches are used for review and build checks; CI means "all team members commit to trunk at least once every 24 hours"; feature flags are recommended. The site says to do it "instead of GitFlow". The page gives no branch-length number. (Advocacy site, community source.) https://trunkbaseddevelopment.com/
89. Conventional Commits 1.0.0 message shape: `<type>[optional scope]: <description>`, blank line, optional body, optional footers. `fix` maps to PATCH, `feat` to MINOR; a breaking change (footer `BREAKING CHANGE: ...` or `!` before the colon, e.g. `feat!: ...`) maps to MAJOR. https://www.conventionalcommits.org/en/v1.0.0/

### 1.H Git internals: objects, refs, detached HEAD (added 2026-11, deepening)

90. "Git is a content-addressable filesystem": a key-value store where content goes in and a unique key comes back. `git hash-object -w --stdin` stores content in `.git/objects` and prints a 40-character SHA-1 (hash of content plus a header). Stored as one file per object; the directory is the first 2 characters, the file name the remaining 38. https://git-scm.com/book/en/v2/Git-Internals-Git-Objects
91. Object types seen on the page: blob (file content, no file name), tree (entries of blob or subtree hash plus mode, type and file name, like a directory), commit (top-level tree, parent commits, author/committer, message). `git cat-file -t <sha>` prints the type; `git cat-file -p <sha>` prints the content. The page excerpt read did not define the tag object. https://git-scm.com/book/en/v2/Git-Internals-Git-Objects
92. A branch is "a simple pointer or reference to the head of a line of work": a file under `.git/refs/heads/`. Safe way to move one: `git update-ref refs/heads/master <sha>`. https://git-scm.com/book/en/v2/Git-Internals-Git-References
93. `HEAD` "is a symbolic reference to the branch you're currently on" (`cat .git/HEAD` gives `ref: refs/heads/master`); `git symbolic-ref HEAD` reads it. When HEAD instead holds a SHA-1 (checking out a tag, commit or remote branch) the repo is in "detached HEAD" state. https://git-scm.com/book/en/v2/Git-Internals-Git-References
94. Tags at ref level: lightweight tag = a ref under `refs/tags` that never moves; annotated tag = a tag object, with the ref pointing at the tag object, not the commit. Remote-tracking refs live under `refs/remotes/` and are read-only: you can check one out but HEAD will not point symbolically at it. https://git-scm.com/book/en/v2/Git-Internals-Git-References
95. Detached HEAD (git-checkout page): "`HEAD` refers directly to commit `b`... simply that `HEAD` refers to a specific commit, as opposed to referring to a named branch." Commits made there are referenced only by HEAD; after you switch away "nothing refers to commit `f`. Eventually commit `f` (and by extension commit `e`) will be deleted by the routine Git garbage collection process, unless we create a reference". Keep them with `git switch -c foo` (or `git checkout -b foo`; leaves detached state), `git branch foo` or `git tag foo` (both leave HEAD detached). After moving away, find the commit with `git reflog -2 HEAD` or `git log -g -2 HEAD`. https://git-scm.com/docs/git-checkout
96. `git switch --detach [<start-point>]` "Switch to a commit for inspection and discardable experiments" (example `git switch --detach HEAD~3`, which prints `HEAD is now at 9fc9555312 ...`). To keep the work: `git switch -c good-surprises`. https://git-scm.com/docs/git-switch

### 1.I Exit status of a Python script, and the hash example (added 2026-12-01, fix)

97. Python interpreter exit status: the `Py_RunMain` page says the return value is "`0` if the interpreter exits normally (that is, without raising an exception), the exit status of an unhandled `SystemExit`, or `1` for any other unhandled exception." So a script that dies with an uncaught exception (for example `ValueError`) exits 1. https://docs.python.org/3/c-api/interp-lifecycle.html
98. `sys.exit(arg)`: integer arg is the exit status (default zero); zero is "successful termination", nonzero "abnormal termination"; "Most systems require it to be in the range 0-127"; `None` equals zero; any other object is printed to stderr and gives exit code 1. The sys page itself does NOT state the uncaught-exception exit status (fact 97's page does). https://docs.python.org/3/library/sys.html
99. Hash example: the Pro Git objects page shows `echo 'test content' | git hash-object -w --stdin` printing `d670460b4b4aece5915caf5c68d12f560a9fe3e4`. It gives no hash for the input `hello` plus newline, so no hash for that input is sourced. Lab Step 30 should say "a 40-character SHA; note it" and derive the `.git/objects/<first 2 chars>` and `cat-file` lines from the printed value. https://git-scm.com/book/en/v2/Git-Internals-Git-Objects

## 2. Setup facts

- Git install. `git --version` verifies. Official per-platform pages:
  - macOS: `brew install git` (Homebrew), or `sudo port install git` (MacPorts), or `xcode-select --install` (Xcode Command Line Tools). https://git-scm.com/install/mac
  - Windows: standalone installer (recommended), or `winget install --id Git.Git -e --source winget`, or `choco install git`. The page says the winget and Chocolatey packages are not maintained by the Git for Windows project and may lag. https://git-scm.com/install/windows
  - Debian/Ubuntu: `apt-get install git`; Fedora: `dnf install git`. The page shows them with a root `#` prompt; prefix with `sudo` if not root. https://git-scm.com/install/linux
- GitHub CLI (`gh`) is optional. Linux apt and dnf install steps (multi-line, adds the official repo) are at https://github.com/cli/cli/blob/trunk/docs/install_linux.md (Debian/Ubuntu ends `sudo apt install gh -y`; Fedora DNF5 ends `sudo dnf install gh`). The macOS and Windows commands (`docs/install_macos.md#homebrew`, `docs/install_windows.md#winget`) were not opened; the README only links to them. https://github.com/cli/cli#installation
- Account: a free GitHub account is needed for the PR steps. To open a PR in a public repo you need write access to "the head or the source branch" (organization-owned repos: be a member of the organization); without write permission to the repository you can fork it first. https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request
- Set identity before the first commit: `git config --global user.name "John Doe"` and `git config --global user.email johndoe@example.com` (omit `--global` inside a repo to set it for that repo only). https://git-scm.com/book/en/v2/Getting-Started-First-Time-Git-Setup
- No API key and no model cost for this topic. No required environment variables. For gh in automation `GH_TOKEN` is the documented variable for fine-grained tokens. https://cli.github.com/manual/gh_auth_login
- Set the default branch once: `git config --global init.defaultBranch main`. https://git-scm.com/docs/git-init
- (added 2026-11, deepening) Deepening topics need no new installs. `git-filter-repo` is a separate tool, not part of core Git; the GitHub page requires version 2.47 or later for `--sensitive-data-removal` (install route not opened). https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
- (added 2026-11, deepening; corrected 2026-12-01) Merge-method choices (merge, squash, rebase), "Require review from Code Owners" and rulesets are repository settings that need admin rights on a GitHub repository (content team's reading; a learner on their own personal repo is its admin). Push protection is separate: user-level push protection is on by default for public repos; repository-level push protection "Requires GitHub Secret Protection to be enabled" and is disabled by default. Whether Secret Protection is available or free on a personal private repo is NOT verified, so it may carry a cost; the lab must not depend on it. Secret scanning for public repos runs for free. https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection and https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning
- (added 2026-11, deepening) All rebase, force-push, stash, cherry-pick, tag and bisect practice can run in a throwaway local repo with a bare local repo as `origin` (no account, no cost). Pushes still need learner approval per the content-team note.

## 3. Reference code

### A. Resolving a conflict (command line)
Source: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line
```text
If you have questions, please
<<<<<<< HEAD
open an issue
=======
ask your question in IRC.
>>>>>>> branch-a
```
```shell
git status
git add .
git commit -m "Resolve merge conflict by incorporating both suggestions"
```
Changes: Unchanged, except that the three commands are grouped into one block and the `cd REPOSITORY-NAME` step is omitted.

### B. Create a pull request from the CLI
Source: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request
```shell
gh pr create --base my-base-branch --head my-changed-branch
```
Changes: Unchanged.

### C. Undo and unstage
Sources: https://git-scm.com/docs/git-revert , https://git-scm.com/docs/git-restore , https://git-scm.com/docs/git-switch
```sh
git revert HEAD~3
git restore --staged hello.c
git switch -c fixup HEAD~3
```
Changes: three one-line examples taken from three pages and put in one block. Each line is unchanged from its page.

### D. Rebase onto a new base, and rewrite with a todo list (added 2026-11, deepening)
Source: https://git-scm.com/docs/git-rebase
```sh
git rebase --onto master next topic
git rebase -i HEAD~5
```
```text
pick deadbee The oneline of this commit
pick fa1afe1 The oneline of the next commit
```
Changes: the two commands and the todo lines come from different parts of the page and are put in one block. Each is unchanged from the page.

### E. Safer force push and stash round trip (added 2026-11, deepening)
Sources: https://git-scm.com/docs/git-push (force-with-lease forms), https://git-scm.com/docs/git-stash (push, pop, list)
```sh
git push --force-with-lease=main:<expected-sha> origin main
git stash push -u -m "wip: parser"
git stash list
git stash pop
```
Changes: the `--force-with-lease=<refname>:<expect>` form is the page's syntax, filled in with `main`, `origin` and a placeholder SHA by me; the page gives no complete command line for it. The stash commands combine synopsis forms (`push`, `-u`, `-m <message>`, `list`, `pop`) with my own message text `"wip: parser"`. Not run.

### F. Bisect with a script (added 2026-11, deepening)
Source: https://git-scm.com/docs/git-bisect
```sh
git bisect start HEAD v1.2 --
git bisect run make
git bisect reset
```
Changes: unchanged (inline comments removed).

## 4. Versions

Checked 2026-11-25; install pages re-checked 2026-11-26.
- Git: 2.56.1 is shown as the latest version on https://git-scm.com/install/mac and https://git-scm.com/install/windows (Windows build shown as `git version 2.56.1.windows.1`; no release date on the pages).
- `git init` page: default branch `master` until Git 3.0. https://git-scm.com/docs/git-init
- GitHub CLI: the README page shows no latest version. Version numbers on it appear only in examples. https://github.com/cli/cli#installation

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| About Git (GitHub Docs) | https://docs.github.com/en/get-started/using-git/about-git | Distributed VCS, commits, branches, merge | None | 10 min | Essential |
| Creating a pull request | https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request | Web, CLI and Desktop PR steps, drafts, base and compare | A GitHub account, 1.1 | 15 min | Essential |
| Resolving a merge conflict using the command line | https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line | Markers, resolving, delete conflicts | A repo with two branches | 15 min | Essential |
| git-revert, git-restore, git-reset reference | https://git-scm.com/docs/git-revert (also /git-restore, /git-reset) | Undoing changes at three levels | Basic commits | 30 min | Essential |
| About pull request merges (added 2026-11, deepening) | https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges | Merge commit vs squash vs rebase and merge, indirect merges | A PR | 10 min | Essential |
| gh pr merge manual (added 2026-11, deepening) | https://cli.github.com/manual/gh_pr_merge | Merge flags, `--auto`, `--delete-branch` | gh installed | 5 min | Optional |
| git-rebase and git-push references (added 2026-11, deepening) | https://git-scm.com/docs/git-rebase , https://git-scm.com/docs/git-push | Rebase, interactive todo, `--onto`, force-with-lease, `-u`, `push.default` | Branches, merge | 30 min | Essential |
| Pro Git: Remote branches (added 2026-11, deepening) | https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches | Remote-tracking and tracking branches, fetch, `branch -vv`, delete remote branch | Basic push | 20 min | Essential |
| git-fetch, git-pull, git-stash, git-cherry-pick, git-tag, git-bisect references (added 2026-11, deepening) | https://git-scm.com/docs/git-fetch (also /git-pull, /git-stash, /git-cherry-pick, /git-tag, /git-bisect) | Sync, shelving work, backports, release tags, bug search | Basic commits | 45 min | Optional |
| Removing sensitive data from a repository (added 2026-11, deepening) | https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository | Rotate, filter-repo, force push, residual copies | Force push | 15 min | Essential |
| About push protection (added 2026-11, deepening) | https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection | Blocking secret pushes, bypass reasons, defaults | A GitHub repo | 10 min | Optional |
| About code owners and reviewing a PR (added 2026-11, deepening) | https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners , https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/reviewing-proposed-changes-in-a-pull-request | CODEOWNERS syntax, review types | A PR | 20 min | Optional |
| Pro Git: Git Objects and References (added 2026-11, deepening) | https://git-scm.com/book/en/v2/Git-Internals-Git-Objects , https://git-scm.com/book/en/v2/Git-Internals-Git-References | Blobs, trees, commits, refs, HEAD, tags | Basic Git | 30 min | Optional |
| git-reflog reference | https://git-scm.com/docs/git-reflog | Finding past HEAD positions, expiry | git reset | 10 min | Optional |
| First-Time Git Setup (Pro Git) | https://git-scm.com/book/en/v2/Getting-Started-First-Time-Git-Setup | `git config user.name` / `user.email`, global vs per-repo | Git installed | 5 min | Essential |
| git-remote, git-init, git-branch, git-log, git-add, gitignore references | https://git-scm.com/docs/git-remote (also /git-init, /git-branch, /git-log, /git-add, /gitignore, /git) | `remote add`, `init --bare`, `branch <name> <hash>`, `log --oneline`, `add`, ignore patterns, `-C` | Basic commits | 25 min | Optional |
| Git install pages | https://git-scm.com/install/mac , /install/windows , /install/linux | Official install commands | None | 5 min | Essential |
| gh auth login manual | https://cli.github.com/manual/gh_auth_login | Authenticate the GitHub CLI | gh installed | 10 min | Optional |

## 6. Maturity

Established. Git, branches, pull requests and conflict resolution are long-standing core practice, and the docs read are current official pages. Small moving part: the default branch name is still `master` in git itself but `main` is expected with Git 3.0.

Added 2026-11 (deepening): rebase, stash, cherry-pick, tags, bisect, merge methods and CODEOWNERS are Established. Push protection's AI-detected secrets is described by the page as public preview (Emerging). Trunk-based vs feature-branch is a team-practice choice, not a tool fact. `--force-with-lease` bare forms are called "experimental" by the git-push page itself.

## 7. Team advice, not from the docs

(added 2026-11, deepening) The items below are the content team's judgement, not sourced:
- Merge method choice: squash for short PRs with noisy commits, merge commit when individual commits matter, rebase-and-merge for linear history. Pick one per repo and say so in the README.
- Rebase only commits nobody else has based work on. If you must push a rebased branch, use `--force-with-lease`, never bare `--force`. Reading of fact 64/65: a background `git fetch` moves the remote-tracking ref, so bare `--force-with-lease` can then pass without you having looked at the new remote commits; the explicit `--force-with-lease=<ref>:<sha>` form and `--force-if-includes` exist to close that gap. The git-push page states the options, not this scenario.
- Prefer `git fetch` then inspect (`git log HEAD..origin/main`), then merge or rebase, over a blind `git pull` while learning. Set `pull.rebase` explicitly (content team's reason: plain `git pull` behaviour has differed across Git versions and machines; the git-pull page itself says plain `git pull` acts as `--ff-only` when no `--rebase` flag is given, see fact 48).
- Practice order for lab: create divergence, hit a rejected push, fix with fetch plus rebase, push with force-with-lease to a local bare remote.
- Secrets: rotate first, always. History rewrite is cleanup, not remediation, because forks, clones and caches can keep the data. Add push protection and a pre-commit scanner (tools not opened here) so it does not happen.
- Use `git stash -u` carefully: `git stash clear` and dropped entries are hard to recover.
- Use `git bisect run` with a small test script that exits 0/1; remind learners that a script crash with exit code above 127 aborts the bisect.
- Tag releases with annotated tags and push them explicitly; use SemVer for libraries, and treat prompt or model-version changes in an agent service as release-worthy (judgement).
- Trunk-based vs feature-branch: for a small team with CI, short-lived branches merged within a day or two match both GitHub flow and trunk-based advice; the trunkbaseddevelopment.com site is advocacy, so present it as one position.
- Conventional Commits are optional; adopt only if a tool (changelog, release automation) reads them.
- Reviewing: review the diff for the PR's stated purpose first, then edge cases; leave suggestions as questions; approve only what you have read.

- Practice in a throwaway repository first. Create the conflict on purpose: edit the same line on two branches.
- Teach the undo ladder by situation: not committed (`git restore`), staged (`git restore --staged`), committed locally (`git reset`), already pushed or shared (`git revert`, because it adds history instead of rewriting it).
- Avoid `git reset --hard` on shared branches and warn that it can discard uncommitted work. Before trying it, make a backup branch (`git branch backup`).
- Recovery after a bad reset: run `git reflog`, find the lost commit hash, then `git branch recovered <hash>`. The reflog page itself gives no walkthrough; the page supports only the `HEAD@{n}` meaning and expiry facts.
- Keep PRs small, with one purpose and a description that says why. Never commit secrets (links to 1.6); add `.gitignore` for `.venv` and `.env` (links to 1.1).
- Local-only route: `git init --bare` a folder to act as the remote, so the PR practice can be simulated without an account (the PR itself needs GitHub).
- Ask the learner for approval before any `git push` or `gh pr create`.
- Reading of conflict markers (content team's, not from a source read): when you run `git merge` on the branch you are on, `HEAD` is that branch, so the block after `<<<<<<< HEAD` is your side. The GitHub page says only "HEAD or base branch".

## 8. Could not verify

- GitHub CLI macOS (Homebrew) and Windows (WinGet) install commands, and its current version: the README only links to subpages not opened.
- The `user.name` / `user.email` entries on the git-config manual page (excerpt cut off; the commands come from the Pro Git setup page). The git-log and git-config pages were also cut off after 100000 characters; the facts used were in the part read.
- `HEAD~N` notation was not re-sourced in this fix (the revisions page was not opened). Only `git reset --soft HEAD~5` use (fact 25) is sourced. (Updated 2026-11: "stash", "untracked" and `--set-upstream` are now sourced in facts 53 and 66-69.)
- Exact text of Git's "CONFLICT (content): Merge conflict in ..." and "Automatic merge failed; fix conflicts and then commit the result." messages: not in the pages read.
- Branch protection and merge queue: not opened. (Updated 2026-11: merge methods and `gh pr merge` are now sourced in facts 38-43.)
- Release date of Git 2.56.1.
- (added 2026-11, deepening) Still not verified: branch protection / rulesets "required checks" pages; merge queue; install route for `git-filter-repo`; (Corrected 2026-12-01: the git-pull default is now read, see fact 48; what an unset `pull.rebase` does on older Git versions is not on that page); the literal `[rejected] ... (non-fast-forward)` text and Git's "divergent branches" hint (neither is on the pages read); the tag object definition on the Pro Git objects page (excerpt did not define it); whether `git push` sends tags by default (git-tag page silent; only `--tags` is sourced); the git-config `branch.<name>.merge` entry; secret-scanning tools (gitleaks etc.) not opened; `git filter-branch` and BFG not opened; pull-request pages were read through WebFetch summaries, so quotes are as returned by the tool.
