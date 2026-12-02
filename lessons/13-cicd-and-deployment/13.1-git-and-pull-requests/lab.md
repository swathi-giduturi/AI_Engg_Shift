Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# Lab 13.1: Git and pull requests

**Time:** about 60 to 75 minutes for Parts A to C, plus about 75 minutes for Parts D to H (added 2026-11, deepening). **Cost:** nothing. No model is called and no API key is needed. Parts A, B and D to H stay on your machine: every "push" in them goes to a bare folder on your disk. Part C (optional) uses a free GitHub account and is marked **NEEDS YOUR APPROVAL**.

**What you will do:** make a repository, branch, create a conflict on purpose, resolve it, abort a second conflict, undo bad changes four ways, push to a local "remote", and (optionally) open a pull request. Parts D to H add: a rejected push, fetch, rebase and `--force-with-lease`, bisect, cherry-pick, tags, stash, the object store and detached HEAD, a leaked secret in history, and CODEOWNERS on paper.

Setting your name, `.gitignore` lines, `git log --oneline` and `git remote add` are sourced in resources.md (facts 29, 33, 34, 31). Two things are still unverified: using a local folder path as a remote URL (Step 13), and what `gh repo create --clone` leaves behind (Step 15). Parts D to H also use `git clone`, `git rev-parse`, `git describe` and `git log -1`, which resources.md does not cover; they are used only to copy a repository, print a SHA or read a message. Where output differs from what is written here, check the docs listed in resources.md. Hashes in the expected output are shown as `<hash>`; yours will differ.

---

## Setup

1. Check Git is installed.

   ```sh
   git --version
   ```

   **You should see:** a version line such as `git version 2.x.x`. If the command is not found, follow the install guide for your platform linked from https://git-scm.com/install/.

2. Environment variables: **none needed.** Do not put any real secret in any file in this lab. Where a file needs a "secret", the lab uses an obviously fake value.

3. Optional, for Part C only: a free GitHub account and the GitHub CLI (`gh`, https://github.com/cli/cli#installation). The web route works without `gh`.

4. Work in a throwaway place. Pick a folder that is not inside another Git repository.

---

## Part A: local repository, conflict, undo (nothing leaves your machine)

### Step 1: create the repository

```sh
mkdir git-practice
cd git-practice
git init -b main
ls -a
git status
```

**You should see:** `ls -a` lists a `.git` folder. `git status` says you are on branch `main` and there are no commits yet (exact wording may vary by Git version).

**Why:** `git init` creates `.git`, where the history lives. `-b main` names the first branch `main` whatever your Git's default is (lesson 3.1, 3.3).

### Step 2: tell Git who you are (this repository only)

```sh
git config user.name "Practice Learner"
git config user.email "learner@example.com"
```

**You should see:** no output.

**Why:** Every commit records a name and email (resources.md fact 29). Without `--global`, the setting applies only to this repository, so your personal settings are untouched. The values are synthetic. (Lesson section 5, Before Part 1.)

### Step 3: ignore `.venv` and `.env` before the first commit

```sh
mkdir .venv
touch .venv/placeholder
printf "API_KEY=not-a-real-key\n" > .env
printf "If you have questions, please\ncontact us.\n" > README.md
git status
```

**You should see:** `.venv/`, `.env` and `README.md` all listed as untracked.

Now create the ignore file:

```sh
printf ".venv\n.env\n" > .gitignore
git status
```

**You should see:** `.venv` and `.env` are gone from the list. `.gitignore` and `README.md` are listed.

**Why:** a `.gitignore` file lists things Git should leave out. Here it keeps your virtual environment (topic 1.1) and your secrets file out of the history (lesson mistake 13). The `.env` here holds a fake value, but the habit is what matters. (`.gitignore` syntax: lesson section 6, Security; resources.md fact 33.)

### Step 4: two-step save

```sh
git add .
git status
git commit -m "Add README and .gitignore"
git log --oneline
```

**You should see:** after `git add .`, `git status` shows `.gitignore` and `README.md` as staged ("to be committed"). After the commit, `git log --oneline` shows one commit.

**Why:** `git add` moves changes from the working tree to the index. `git commit` records the index (lesson 3.2). `git log --oneline` is a read-only way to list commits, one line each (resources.md fact 34).

### Step 5: see what happens if you skip `git add` (mistake 1)

```sh
printf "Thanks!\n" >> README.md
git commit -m "Add thanks line"
git status
```

**You should see:** Git refuses to make a commit, saying there is nothing staged (exact wording may vary), and `git status` shows `README.md` as modified but not staged.

**Why:** the edit is in the working tree only. Now do it properly:

```sh
git add README.md
git commit -m "Add thanks line"
```

**You should see:** a commit is made. `git log --oneline` now shows two commits.

### Step 6: branch and create a conflict on purpose

```sh
git switch -c branch-a
printf "If you have questions, please\nask your question in IRC.\n" > README.md
git add .
git commit -m "Point questions to IRC"

git switch -
printf "If you have questions, please\nopen an issue\n" > README.md
git add .
git commit -m "Point questions to issues"
```

**You should see:** `git switch -c branch-a` reports you switched to a new branch. `git switch -` returns you to `main`. Two commits, one on each branch.

**Why:** both branches have now changed line 2 of the same file, so Git will not be able to choose between them (lesson 3.5). Note that the "Thanks!" line is gone from both versions because `printf ... >` replaced the whole file. That is fine for this lab.

### Step 7: merge and read the markers

```sh
git merge branch-a
git status
cat README.md
```

**You should see:** `git merge` reports a conflict in `README.md` and that the merge is unfinished. Write down the exact message, because the lesson did not record it. `git status` lists `README.md` as "both modified". `cat README.md` shows:

```text
If you have questions, please
<<<<<<< HEAD
open an issue
=======
ask your question in IRC.
>>>>>>> branch-a
```

**Why:** `<<<<<<< HEAD` to `=======` is the HEAD side. The GitHub page says "HEAD or base branch"; reading that as "your current branch (`main`)" is the content team's reading, not the page's wording. `=======` to `>>>>>>> branch-a` is the other branch. Line 1 sits outside the markers because both sides agree on it.

**Check yourself:** which text came from `main`? (Answer: "open an issue".)

### Step 8: resolve it

Open `README.md` in your editor. Make the whole file read exactly:

```text
If you have questions, please
open an issue or ask your question in IRC.
```

All three marker lines must be gone. Then:

```sh
cat README.md
git status
git add .
git commit -m "Resolve merge conflict by incorporating both suggestions"
git status
git log --oneline
```

**You should see:** `cat` shows two clean lines. The final `git status` reports a clean working tree. The log shows the merge commit on top.

**Why:** editing is the real work; Git only waits until you stage the file (lesson 4). Git does not check that your text makes sense, so always `cat` the file before `git add`.

### Step 9: practise giving up on a merge

```sh
git switch -c branch-b
printf "If you have questions, please\nemail the team.\n" > README.md
git add .
git commit -m "Point questions to email"

git switch -
printf "If you have questions, please\ncall the help desk.\n" > README.md
git add .
git commit -m "Point questions to phone"

git merge branch-b
git status
git merge --abort
git status
cat README.md
```

**You should see:** a conflict again. After `git merge --abort`, `git status` is clean and `README.md` says "call the help desk." (the pre-merge state on `main`).

**Why:** `--abort` reconstructs the state from before the merge. It works cleanly because your working tree was committed before the merge (lesson mistake 4). `branch-b` stays unmerged; we leave it.

### Step 10: undo ladder, rungs 1 and 2 (not committed, staged)

```sh
printf "oops\n" >> README.md
git add .
git status
git restore --staged README.md
git status
cat README.md
git restore README.md
cat README.md
git status
```

**You should see:** after `git add`, the change is staged. After `git restore --staged`, the change is unstaged but "oops" is still in the file. After `git restore README.md`, "oops" is gone and the tree is clean.

**Why:** `--staged` touches only the index. Plain `git restore <path>` overwrites the working-tree file from the index, so the edit is discarded for good (lesson 3.8).

### Step 11: rung 4 (a commit you want undone with history kept)

```sh
printf "a bad line\n" >> README.md
git add .
git commit -m "Bad change"
git revert --no-edit HEAD
git log --oneline
cat README.md
```

**You should see:** the log shows "Bad change" followed by a new commit that reverts it. `cat` shows the file without "a bad line".

**Why:** `git revert` records a new commit that undoes the old one and keeps history. This is the safe choice for work other people already have.

### Step 12: rung 3, `git reset` modes, on a backup

First, combine commits with `--soft`:

```sh
printf "line 1\n" >> README.md
git add .
git commit -m "Temp 1"
printf "line 2\n" >> README.md
git add .
git commit -m "Temp 2"
git reset --soft HEAD~2
git status
git commit -m "Add two lines in one commit"
git log --oneline
```

**You should see:** after the reset, `git status` shows `README.md` staged. The log shows one commit "Add two lines in one commit" instead of Temp 1 and Temp 2.

**Why:** `--soft` leaves the working tree and index untouched, so the work is still staged, ready for one new commit (lesson 7). Only do this on commits that are not shared.

Now the dangerous mode, with a safety net:

```sh
printf "valuable\n" >> README.md
git add .
git commit -m "Valuable local commit"
git branch backup
git reset --hard HEAD~1
git log --oneline
cat README.md
```

**You should see:** the "Valuable local commit" commit is gone from the log and "valuable" is gone from the file. This is exactly why `--hard` is risky.

Recover it two ways:

```sh
git switch backup
git log --oneline
git switch -
git reflog
```

**You should see:** on `backup`, the valuable commit is still there. `git reflog` lists recent moves of `HEAD`, including the commit before the reset. Copy the short hash next to "Valuable local commit", then:

```sh
git branch recovered <hash>
git switch recovered
git log --oneline
git switch -
```

**You should see:** `recovered` has the commit. (Replace `<hash>` with the real hash.)

**Why:** a branch is a name for a commit, so naming the lost commit saves it. The reflog is local and expires (90 days, 30 for unreachable commits), and it never holds edits you did not commit.

**Check yourself:** if you had edited a file but not committed, and then run `git reset --hard`, would the reflog bring the edit back? (Answer: no.)

---

## Part B: push without an account (local-only route)

Nothing leaves your machine here: the "remote" is a folder on your disk.

### Step 13: make a bare folder to act as the remote

Go up one level from `git-practice`, then:

```sh
cd ..
git init --bare git-practice-remote.git
cd git-practice
git remote add origin ../git-practice-remote.git
git switch main
git push --set-upstream origin HEAD
```

**You should see:** Git reports it pushed `main` to `origin`.

**Why:** `git init --bare` makes a repository with no working tree, suited to be a shared copy. `git remote add origin <place>` gives the short name `origin` to that place. (`git remote add <name> <URL>`: resources.md fact 31. Using a local folder path as the URL is not confirmed by the docs read; if it fails, check the git-remote page.) `git push --set-upstream origin HEAD` pushes the current branch, as in the GitHub quickstart.

### Step 14: push a topic branch

```sh
git switch -c add-contact
printf "Contact: team@example.com\n" >> README.md
git add .
git commit -m "Add contact line"
git push --set-upstream origin HEAD
git -C ../git-practice-remote.git branch
```

**You should see:** the last command lists `main` and `add-contact` in the remote folder.

**Why:** this is steps 5 and 6 of the lesson's flow. Only the pull request (step 7) needs GitHub. `git -C <folder>` just runs the command in another folder, as a check.

---

## Part C (optional): a real pull request on GitHub: NEEDS YOUR APPROVAL

**Stop and decide.** These commands create a private repository on your GitHub account and send work to it. Do not run them, and do not let an assistant run them, until you have approved. If you have no account, skip to "Wrap-up".

Use a throwaway repository name. Never push anything real or secret.

### Step 15: sign in and create the repository

```sh
cd ..
gh auth login
gh repo create git-practice-pr --private --clone
cd git-practice-pr
ls -a
git status
```

**You should see:** `gh auth login` walks you through a browser login. The new clone has a `.git` folder. Note what `git status` says, including the branch name. (What `--clone` leaves for an empty repository was not confirmed by the brief. If the branch is not `main`, use that name wherever the next steps say `main`.)

**Why:** the token goes into the system credential store, or a plain text file if there is none. Know where it lives (lesson 6).

### Step 16: a first commit on the base branch

```sh
printf "# git-practice-pr\n" > README.md
git add .
git commit -m "Add README"
git push --set-upstream origin HEAD
```

**You should see:** the push succeeds and the repository on GitHub now shows `README.md`.

### Step 17: a topic branch and the pull request

```sh
git switch -c clarify-questions
printf "Questions? Open an issue.\n" >> README.md
git add .
git commit -m "Say where to ask questions"
git push --set-upstream origin HEAD
gh pr create --base main --head clarify-questions --title "Clarify where to ask questions" --body "Why: readers did not know where to ask."
```

**You should see:** `gh pr create` prints the URL of the new pull request. Open it. Base is `main`, compare is `clarify-questions`, and the title and description are as typed.

**Why:** a pull request always names two different branches (lesson 3.7). The web route does the same: pick the branch, click "Compare & pull request", set base and compare, add title and description, click "Create Pull Request".

If you want to try a draft, repeat with a new branch and add `--draft`.

### Step 18: merge it: NEEDS YOUR APPROVAL

Merge from the terminal (with the `clarify-questions` branch checked out, `gh pr merge` with no argument picks that branch's pull request):

```sh
gh pr merge --squash --delete-branch
```

**You should see:** the pull request shows as merged on GitHub, and the branch is deleted locally and on the remote. If `gh` says squash is not allowed, the repository does not allow that method: use `--merge` or `--rebase` instead, or change the setting in the repository.

**Why:** `--squash` puts the PR's commits on `main` as one commit and loses the intermediate commits. `--delete-branch` removes the branch locally and remotely. Other flags you should know but not use here: `--auto` merges once required conditions are met, `--admin` merges even if they are not (an exception, not a habit), and `--match-head-commit <SHA>` merges only if the PR head is still that SHA. (Lesson 3.10; resources.md facts 38 and 42.)

When finished, you may delete the practice repository in its Settings page on GitHub (check GitHub's docs for the exact place).

---

## Part D: two people, a rejected push, rebase and force-with-lease (added 2026-11, deepening)

Everything here stays on your machine. "Alice" and "Bob" are two folders; the shared remote is a bare folder. No account, no cost. Go to a folder that is not inside any repository (not inside `git-practice`).

### Step 19: one remote, two working copies

```sh
mkdir sync-lab
cd sync-lab
git init --bare -b main origin.git
git init -b main alice
cd alice
git config user.name "Alice Learner"
git config user.email "alice@example.com"
printf "line 1\n" > app.txt
git add .
git commit -m "Add app"
git remote add origin ../origin.git
git push --set-upstream origin HEAD
cd ..
git clone origin.git bob
cd bob
git config user.name "Bob Learner"
git config user.email "bob@example.com"
git log --oneline
git branch -vv
```

**You should see:** `git log --oneline` shows one commit, "Add app". `git branch -vv` shows `main`, the short hash, and `[origin/main]` with no ahead or behind numbers.

**Why:** `git clone` (not covered in resources.md; it just copies the bare repo) gives Bob a repo whose `main` tracks `origin/main`. The `[origin/main]` text is the upstream link from section 3.9; `-vv` lists it.

### Step 20: both commit, one push is rejected

```sh
printf "bob\n" > bob.txt
git add .
git commit -m "Bob adds bob.txt"
git push
cd ../alice
printf "alice\n" > alice.txt
git add .
git commit -m "Alice adds alice.txt"
git push
```

**You should see:** Bob's push succeeds. Alice's push is refused, and the message contains the word "rejected". Write down the exact text; the lesson did not record it.

**Why:** the remote `main` now holds Bob's commit, which Alice does not have. Her push would throw it away, so Git refuses: "the destination must be an ancestor of the source commit". Do not reach for `--force`.

### Step 21: fetch, inspect, and see why `--ff-only` fails

```sh
git branch -vv
git fetch
git branch -vv
ls
git log --oneline HEAD..origin/main
git log --oneline origin/main..HEAD
git pull --ff-only
git status
```

**You should see:**

- The first `git branch -vv` shows `[origin/main: ahead 1]`. Alice has not fetched, so the numbers are stale: they only count "since the last time you fetched".
- After `git fetch`, it shows `[origin/main: ahead 1, behind 1]`.
- `ls` shows `alice.txt` and `app.txt` but no `bob.txt`: fetch does not touch your working directory.
- `HEAD..origin/main` lists "Bob adds bob.txt". The mirror command lists "Alice adds alice.txt".
- `git pull --ff-only` fails because the branches have diverged, and changes nothing. `git status` stays clean.

**Why:** fetch moves `origin/main` only. `--ff-only` "fails if your local branch has diverged from the remote branch". Looking before integrating is the habit the lesson recommends over a blind `git pull`.

**Do this once:** `git config pull.rebase true` sets the pull mode for this repo, so you never rely on a default (per the current git-pull page, a plain `git pull` with no `--rebase` flag or config acts as `--ff-only`, and `--rebase` with no value means `--rebase=true`; the reason to set it explicitly is that behaviour has differed across Git versions and machines).

### Step 22: integrate with a rebase

```sh
git log --oneline
git rebase origin/main
git log --oneline
ls
git push
git branch -vv
```

**You should see:** the first log lists "Alice adds alice.txt" with hash X, then "Add app". After the rebase, the log lists "Alice adds alice.txt" with a **different** hash, then "Bob adds bob.txt", then "Add app". `ls` now includes `bob.txt`. The push succeeds, and `git branch -vv` shows `[origin/main]` with no counts.

**Why:** rebase replays your commit on top of the fetched tip, creating a new commit (A') and moving your branch to it. The old commit is left behind. The push is now a fast-forward, so no force is needed.

### Step 23: rebase a pushed branch, then force-with-lease

```sh
git switch -c topic
printf "t1\n" > t1.txt
git add .
git commit -m "Add t1 on topic"
git push --set-upstream origin HEAD
git switch main
printf "m1\n" > m1.txt
git add .
git commit -m "Add m1 on main"
git push
git switch topic
git rebase main
git log --oneline
git push
```

**You should see:** after the rebase, `topic` is "Add t1 on topic" (new hash), "Add m1 on main", "Alice adds alice.txt", "Bob adds bob.txt", "Add app". The final plain `git push` is refused (the rebased topic is not a fast-forward of the pushed one).

Now the safer force:

```sh
OLD=$(git rev-parse origin/topic)
echo "$OLD"
git push --force-with-lease=topic:$OLD origin topic
git -C ../origin.git log --oneline topic
```

**You should see:** a 40-character SHA, a successful forced update, and the bare repo's `topic` log matching Alice's.

**Why:** `--force-with-lease=<ref>:<expect>` overrides the refusal only "if the current value of the remote ref is the expected value". `git rev-parse` (not in resources.md) just prints the SHA; here `origin/topic` is the value Alice last saw. Only do this to a branch nobody else has based work on.

### Step 24: watch the lease protect a teammate

```sh
cd ../bob
git fetch
git checkout topic
printf "bob on topic\n" > bobt.txt
git add .
git commit -m "Bob adds bobt.txt"
git push
cd ../alice
git reset --soft HEAD~1
git commit -m "Add t1 on topic, reworded"
OLD=$(git rev-parse origin/topic)
git push --force-with-lease=topic:$OLD origin topic
git fetch
git log --oneline topic..origin/topic
```

**You should see:** Bob's push succeeds. Alice rewrites her last commit (`--soft` keeps the files staged). Her forced push is **refused**, because the remote `topic` is no longer the value she expected. After `git fetch`, the last log lists "Bob adds bobt.txt" and her old, pre-reword "Add t1 on topic".

**Why:** a plain `--force` would have deleted Bob's commit from the remote. The lease noticed. The next move is to talk to Bob and integrate; that is outside this lab.

**Check yourself:** what if Alice had run `git fetch` first, then bare `git push --force-with-lease` with no `:<expect>`? (Answer, the content team's reading in lesson 3.11: it would pass and overwrite Bob's commit. Bare form compares against the remote-tracking branch, and the fetch just moved it without Alice reading the new commit. The explicit SHA form, with a SHA you actually looked at, or `--force-if-includes`, closes that gap.)

---

## Part E: bisect, cherry-pick, tags and stash (added 2026-11, deepening)

All local. Go up to `sync-lab` (not a repository) and make a fresh repo.

### Step 25: a history with one bad commit, and an annotated tag

```sh
cd ..
mkdir tools-lab
cd tools-lab
git init -b main
git config user.name "Practice Learner"
git config user.email "learner@example.com"
for v in "good 1" "good 2" "broken 3" "broken 4" "broken 5"; do
  printf '%s\n' "$v" > value.txt
  git add .
  git commit -m "value: $v"
done
git log --oneline
git tag -a v0.1.0 -m "First release" HEAD~4
git tag -l
```

**You should see:** five commits, newest "value: broken 5". `git tag -l` prints `v0.1.0`.

**Why:** `HEAD~4` is "value: good 1", the first commit. `-a` with `-m` makes an annotated tag (release-grade); `git tag <name> [<commit>]` defaults to `HEAD` when no commit is given.

### Step 26: find the bad commit with a script

```sh
printf 'grep -q good value.txt\n' > ../check.sh
git bisect start HEAD v0.1.0 --
git bisect run sh ../check.sh
git bisect reset
git status
```

**You should see:** lines like `Bisecting: N revisions left to test after this (roughly M steps)`, then Git names the first bad commit: "value: broken 3". After `reset`, you are back on `main` with a clean tree.

**Why:** the script sits outside the repo so checkouts do not touch it. `grep -q` exits 0 when "good" is found (good) and 1 when not (bad), which are the codes `bisect run` reads. Five commits need only two or three tests: binary search.

Now break the script on purpose:

```sh
printf 'exit 255\n' > ../bad.sh
git bisect start HEAD v0.1.0 --
git bisect run sh ../bad.sh
git bisect reset
```

**You should see:** the run stops with an error about the exit code, and no "first bad commit" is printed.

**Why:** codes 128 and above, and 255, abort the bisect. Only 0 (good), 1 to 127 except 125 (bad) and 125 (skip) are valid. An uncaught Python exception exits 1 (resources.md fact 97, docs.python.org interp-lifecycle), which `bisect run` reads as bad. Optional confirmation: run `python -c "import no_such_module"; echo $?` and note the number. Exercise Part 2 depends on this, so write down what you saw. `bisect reset` is needed to leave the half-finished session.

### Step 27: backport a fix with cherry-pick, then tag it

```sh
printf "fix\n" > fix.txt
git add .
git commit -m "Add fix"
git switch -c release v0.1.0
git cherry-pick -x main
git log -1
ls
git tag -a v0.1.1 -m "Backport fix"
git tag -l
```

**You should see:** the cherry-pick succeeds. `git log -1` shows the message "Add fix" with a final line `(cherry picked from commit <hash>)`, where `<hash>` is main's "Add fix". `ls` shows `fix.txt` and `value.txt`. `git tag -l` lists `v0.1.0` and `v0.1.1`.

**Why:** the release branch starts at the tag, so it does not have the later "broken" commits. `cherry-pick` applies the change of one commit as a new commit. `-x` records where it came from, which is useful between public branches. A bug fix with no API change is a PATCH bump in SemVer, hence 0.1.1 (0.y.z is initial development, where anything may change).

Optional, `git describe` and lightweight tags:

```sh
git switch main
git describe
git tag light-demo
git describe
git tag -d light-demo
```

**You should see:** both `git describe` outputs start with `v0.1.0` and neither mentions `light-demo`. (`git describe` is not covered in resources.md. The git-tag page says it ignores lightweight tags by default.)

### Step 28: stash, with and without `-u`

```sh
git switch main
printf "edit\n" >> value.txt
printf "wip\n" > scratch.txt
git stash push -m "wip: value edit"
git status
git stash list
git stash pop
git status
```

**You should see:** after `stash push`, `value.txt` is clean but `scratch.txt` is **still there**, untracked. `git stash list` shows one entry starting `stash@{0}:` and containing your message. After `pop`, `value.txt` is modified again and the list is empty.

```sh
git stash push -u -m "wip: with untracked"
git status
ls
git stash pop
ls
```

**You should see:** with `-u`, the tree is clean and `scratch.txt` is gone from the folder; after `pop` both come back.

**Why:** untracked files are not stashed unless you add `-u` (`-a` adds ignored files too).

### Step 29: a stash pop that conflicts

```sh
git restore value.txt
rm scratch.txt
printf "stash version\n" > value.txt
git stash push -m "conflict demo"
printf "main version\n" > value.txt
git add value.txt
git commit -m "Main version"
git stash pop
git status
git stash list
```

**You should see:** `pop` reports a conflict in `value.txt`. `git status` lists `value.txt` as "both modified". `git stash list` **still shows the entry**.

Resolve it:

```sh
printf "resolved\n" > value.txt
git add value.txt
git stash drop
git stash list
git commit -m "Resolve stash conflict"
```

**You should see:** the list is empty after `drop`, and the commit is made.

**Why:** after a conflicted `pop` the entry is kept, and you must run `git stash drop` yourself once you have resolved by hand. Dropping before resolving, or `git stash clear`, can lose work that "may be impossible to recover".

---

## Part F: objects, refs and detached HEAD (added 2026-11, deepening)

Continue in `tools-lab`, on `main`, with a clean tree.

### Step 30: look inside `.git`

```sh
cat .git/HEAD
git symbolic-ref HEAD
printf "hello\n" | git hash-object -w --stdin
```

**You should see:** `ref: refs/heads/main`, then `refs/heads/main`, then a 40-character SHA from `hash-object`. Write it down. The lab does not state its value, because the sources read do not give it. Call it `<sha>`; its first 2 characters are `<xx>` and the other 38 are `<rest>`.

Now use your own value:

```sh
ls .git/objects/<xx>
git cat-file -t <sha>
git cat-file -p <sha>
git cat-file -t HEAD
git cat-file -p HEAD
cat .git/refs/heads/main
```

**You should see:**

- `ls .git/objects/<xx>` lists `<rest>` (the other 38 characters of your SHA).
- `cat-file -t <sha>` prints `blob`, and `-p` prints `hello`.
- For `HEAD`: `commit`, then lines starting `tree`, `parent`, `author` and `committer`, a blank line and the commit message.
- The last command prints the 40-character SHA of the commit `main` points to.

**Why:** Git is a content-addressable filesystem: content in, key out. The directory is the first 2 characters of the SHA and the file name is the rest. A blob is content with no file name. A commit holds a top-level tree, parents, author, committer and message. A branch is a file under `.git/refs/heads/` holding a SHA, and `HEAD` is a symbolic reference to it. (Lesson 3.13.)

### Step 31: commit on a detached HEAD, lose it, find it

```sh
git switch --detach HEAD~1
cat .git/HEAD
printf "d\n" > d.txt
git add .
git commit -m "Detached work"
git switch main
git reflog -2 HEAD
```

**You should see:** `cat .git/HEAD` prints a bare SHA, not `ref: ...`. After `git switch main`, Git may warn that you left a commit behind (wording varies). `d.txt` is gone from the folder. `git reflog -2 HEAD` shows two entries: the move back to `main` on top, and below it `commit: Detached work` with its hash.

Keep the commit:

```sh
git switch -c saved <hash-of-Detached-work>
git log --oneline
ls
```

**You should see:** `saved` lists "Detached work" and `d.txt` exists again.

**Why:** commits made on a detached `HEAD` are referenced only by `HEAD`. Once you switch away nothing refers to them, and garbage collection will eventually delete them. A branch name saves them. Next time run `git switch -c <name>` before you commit.

---

## Part G: a leaked secret stays in history (added 2026-11, deepening)

### Step 32: delete it in a new commit, then find it anyway

```sh
git switch main
printf "FAKE_KEY=not-a-real-key\n" > leak.txt
git add leak.txt
git commit -m "Oops: add key"
git rm leak.txt
git commit -m "Remove key"
ls
git switch --detach HEAD~1
cat leak.txt
git switch main
```

**You should see:** after the second commit, `leak.txt` is not in the folder. After `git switch --detach HEAD~1`, it is back and `cat` prints `FAKE_KEY=not-a-real-key`. The value is fake: never put a real secret in a file for this lab.

**Why:** a new commit that deletes a file does not remove it from older commits. For a real key, step one is to revoke or rotate it. Only then, if you also want it out of history, would you use `git-filter-repo` (a separate tool, version 2.47 or later for `--sensitive-data-removal`; the install route is not in resources.md) with commands like those in lesson 3.15, followed by `git push --force --mirror origin`. This lab does not run them. Even after that, clones, forks, cached views and PRs may keep the data, and collaborators must rebase, not merge, or one merge could bring the tainted history back. Push protection blocks such a push in the first place; it is a repository setting, off by default at repository level.

---

## Part H: CODEOWNERS on paper (added 2026-11, deepening)

CODEOWNERS only works on GitHub, so this step is reasoning, not running. In `tools-lab`:

```sh
mkdir -p .github docs
printf "* @example-org/maintainers\nvalue.txt @example-org/pricing\ndocs/\n" > .github/CODEOWNERS
cat .github/CODEOWNERS
```

The names are made up. Do not commit a real team name that you do not control.

**Predict** the owner of each path, then read the answer:

1. `value.txt`
2. `fix.txt`
3. `docs/guide.md`
4. What would change for `value.txt` if the `*` line were moved to the bottom of the file?

**Answers:** (1) `@example-org/pricing`: "the last matching pattern takes the most precedence", so it beats `*`. (2) `@example-org/maintainers`, from `*`. (3) No owner: the last line is a pattern with no owner, which un-owns that path. (4) It would be owned by `@example-org/maintainers`, because `*` would then be the last match for every path.

**Also on GitHub, not here:** the file must be on the PR's base branch in `.github/`, the root or `docs/`. Owners need `write` access, are requested automatically except on draft PRs, and "Require review from Code Owners" is a branch protection setting. "Request changes" is only advice unless a ruleset or branch protection requires reviews. A PR author cannot approve their own PR.

---

## Wrap-up

You have now done every verb in the outcome: create a repository, work on a branch, resolve a conflict, undo a bad change, and push (plus open a pull request if you did Part C). Write down in your own words the answer to lesson section 9, question 3, and (added 2026-11, deepening) questions 4 to 6, then move to `exercise.md`.

You may delete the `git-practice` and `git-practice-remote.git` folders, and the whole `sync-lab` folder (it holds `alice`, `bob`, `origin.git`, `tools-lab`, `check.sh` and `bad.sh`), when finished.
