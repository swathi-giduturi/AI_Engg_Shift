# Review — 13.1 Git and pull requests

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 1 run, 1 passed, 0 reported failures before fixes; not run: 40 shell or text blocks under deepening headings were not run (Python-only scope), including the Cases 4 and 5 debug setup in debug.md and the lab.md and lesson.md command blocks. The solution.md line 380 Python block is outside the deepening scope. The exercise.md setup_drill.sh shell block was run once only to build the fixture. No py_compile was needed, and no port, network, Docker or paid API was used.
- Links checked: https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning: matched. The alert appears on the 'Security and quality' tab with credential details. Partner secrets go to the provider and are not displayed in repository alerts. Scanning runs automatically for free on public repos. Org-owned private and internal repos need Secret Protection on Team or Enterprise Cloud. User-owned repos are covered only on Enterprise Cloud with EMU, or Enterprise Server with Secret Protection. The page says rotate right away, and calls history removal 'time-intensive' and often unnecessary. It does not say who is notified or how alerts are closed, which agrees with the lesson's 'not verified' note. https://git-scm.com/docs/git-bisect: matched. The 0, 1-127 except 125, 125 and 'any other exit code will abort' rules, exit(-1) giving 255, the 'Bisecting: 675 revisions left to test after this (roughly 10 steps)' output and the old/new versus good/bad no-mixing rule all agree. '128 and above' is an inference, not page text (Minor item 5). https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges: matched. Merge commit uses --no-ff. Squash uses fast-forward, with the 'intermediate commits ... not preserved' trade-off and the short-lived-branch warning. Rebase and merge 'Always updates the committer information and creates new commit SHAs' and drops initially empty commits. An indirect merge is marked merged 'even if branch protection rules' were not satisfied. The page does not mention merge queue. All of this agrees with lesson 3.10 and facts 38-43.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/resources.md — Section 1.I (facts 97-99) and Section 1 generally: Exercise Part 2 depends on two Python facts that resources.md does not contain. Requirement 1 hint and solution.md Part 1B: when a script runs by path, sys.path[0] is the script's folder. solution.md: ModuleNotFoundError is a subclass of ImportError, and IndentationError is a subclass of SyntaxError. Each is marked UNVERIFIED and links the official page, so the files are honest, but the learner's reference script relies on these unsourced claims. FIX: Open https://docs.python.org/3/library/sys.html#sys.path and https://docs.python.org/3/library/exceptions.html. Add facts 100 and 101 quoting the sys.path[0] rule and the exception hierarchy. Then remove the UNVERIFIED tags in exercise.md Requirement 1, solution.md Part 1B and Case 2, and rubric.md Code gaps.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/resources.md — Section 1 (no fact for git clone or git rev-parse); lab.md line 9, Steps 19, 23 and 24; lesson.md Part 5: The lab needs `git clone` to build Bob's copy in Step 19 and `git rev-parse origin/<branch>` to get the lease SHA in Steps 23 and 24 and in lesson Part 5. Neither command is sourced in resources.md. The files say this openly, but both commands are required steps, not just ways of viewing output. FIX: Open https://git-scm.com/docs/git-clone and https://git-scm.com/docs/git-rev-parse. Add one fact each: clone sets up remote-tracking branches and a tracking main, and rev-parse prints the SHA a name points to. Then cite those facts in lab Steps 19 and 23 and in lesson Part 5 instead of the 'not in resources.md' notes.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/resources.md — Fact 82, delegated bypass sentence: Fact 82 still says the 'privileges are "Bypass privileges" or "Exemption from push protection"'. That reads as two names for one privilege. lesson.md 3.15 was corrected to describe two separate privileges, so the brief and the lesson now disagree. FIX: Reword fact 82 to match lesson 3.15. "Bypass privileges" lets an actor bypass push protection and review or approve others' bypass requests. "Exemption from push protection" lets an actor push without triggering push protection at all.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/resources.md — Section 5 Resources table: lesson.md section 10 lists 'About secret scanning' as a source, and fact 82a uses it, but the Section 5 resource table has no row for it. That row would give its coverage, prerequisites, time and Essential/Optional rating. FIX: Add a row: About secret scanning (added 2026-12, deepening) | https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning | alerts, partner reporting, availability | a GitHub repo | 10 min | Optional.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/lesson.md — Section 3.12 Bisect bullet 3; section 5 Part 6 bullet 4; mistake 21: The lesson says codes of '128 and above' abort the bisect, as if the page said so. The git-bisect page says only 'Any other exit code will abort the bisect process' and gives exit(-1) giving 255 as its example. '128 and above' is a correct inference, but the page does not state it. The same wording is in resources.md fact 77. FIX: Write: 'Any other code aborts the bisect (the page's example is exit(-1), which gives 255). That means every code from 128 to 255 aborts it (our inference from "any other exit code").' Make the same change in fact 77.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/lesson.md — Section 5 Part 5, rebase -i block comment 'pick -> reword | edit | squash | fixup | drop': With `git rebase -i HEAD~1`, choosing `drop` removes 'Add t on topic'. The tip of `topic` then becomes 'Add m on main', so Part 6's `git cherry-pick -x topic` onto main would try to re-apply a commit main already has. Choosing squash or fixup with only one commit in the list also fails. The learner gets no warning about either. FIX: Add one line after the block: 'Use reword or edit here; squash and fixup need an earlier commit in the list, and drop would leave nothing for Part 6 to cherry-pick.'
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/review.md — Current status Notes, lines 28 and 42: Stale researcher notes still say 'The git-pull page contradicts itself on the default' and list 'the true git pull default' as not covered. The corrected fact 48 and lesson 3.9 say the opposite: the page is not self-contradicting. This is not learner-facing, but it contradicts the corrected content. FIX: Add '(superseded 2026-12-01: see fact 48)' next to both lines.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/resources.md. It now has 59 new key facts (38-96) in subsections 1.A-1.H, each marked "(added 2026-11, deepening)". I also added setup facts, reference samples D-F, 9 resource rows, and maturity, team-advice and could-not-verify notes. I updated two old "could not verify" lines that are now sourced.

Audit bullets:
- Merging a PR (merge/squash/rebase, gh pr merge): VERIFIED (merge queue not covered by the page).
- git rebase and force-with-lease: VERIFIED. The page calls the bare force-with-lease forms "experimental".
- fetch, pull, tracking branches: VERIFIED. The git-pull page contradicts itself on the default.
- git stash: VERIFIED.
- cherry-pick, tags, semver, bisect: VERIFIED. Whether tags are pushed by default is unconfirmed; only `--tags` is sourced.
- Leaked secret removal and push protection: PARTLY VERIFIED. Scanner tools such as gitleaks were not opened.
- Reviewing a PR and CODEOWNERS: VERIFIED.
- Commit conventions, trunk-based vs feature-branch: PARTLY VERIFIED. Both come from community sites, and neither gives a branch-length number.
- Git internals (objects, refs, detached HEAD): VERIFIED. The tag object type was not defined on the page read.
- Shallow: --set-upstream and fetch/pull are now sourced, as are the merge button and PR habits: VERIFIED.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/. Every DEPTH_AUDIT 13.1 bullet is now covered from resources.md facts 38-96. Additions sit in sections 3.9-3.15, the internals subsection of section 4, Parts 5-6 in section 5, and sections 6-10. Headings are marked "(added 2026-11, deepening)".

I replaced the "not covered" statements for stash, `--set-upstream`, `HEAD` and merging a PR.

Still not covered, because resources.md lacks it:
- merge queue and required-checks pages
- the true `git pull` default
- the literal "[rejected]" text
- whether plain `git push` sends tags
- the install route for `git-filter-repo`

Notes:
- Grep was disabled, so I read DEPTH_AUDIT by line offset. I did not read the 13.1 rows of CODE_CHECK.md.
- code-check.md showed no defect in my files. Its one text mismatch is in debug.md, which I did not touch: Case 2's error is `IndentationError`, not `SyntaxError`.
- None of the new code was run. The Part 5 and 6 scaffolding (`check.sh`, `<good-commit>`) is ours.
- Practice Builder: Practice set for 13.1 deepened; edited in place in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/. Not run.

- lab.md: Step 18 now uses `gh pr merge`; new Parts D–H (Steps 19–32).
- exercise.md: Part 2, a release drill with its own setup script.
- debug.md: Cases 4 (bisect exit 255) and 5 (detached HEAD) with setup script.
- solution.md, rubric.md: matching answers and items.
- quiz.md: Q11–17. interview.md: Q6–9 (senior).
- Code-check fix: Case 2 error is now `IndentationError`, in debug.md and solution.md.

Gaps:
- Grep was disabled, so I never read the DEPTH_AUDIT "13.1" section. I worked from the lesson's added sections 3.9–3.15 instead.
- I did not read curriculum/CODE_CHECK.md; only the folder's code-check.md.
- The lab uses `git clone`, `rev-parse`, `describe` and `log -1`, which resources.md does not cover. They are flagged in the lab.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 2 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 1 run, 1 passed, 0 reported failures before fixes; not run: 40 shell or text blocks under deepening headings were not run (Python-only scope), including the Cases 4 and 5 debug setup in debug.md and the lab.md and lesson.md command blocks. The solution.md line 380 Python block is outside the deepening scope. The exercise.md setup_drill.sh shell block was run once only to build the fixture. No py_compile was needed, and no port, network, Docker or paid API was used.
- Links checked: https://git-scm.com/docs/git-pull: matched. It says '--ff-only' is 'the default when no method for reconciling divergent histories is provided (via the --rebase flags)'. The 'This is the default' sentence under --rebase belongs to the value 'true'. The page states no default for pull.rebase. The abort route via git merge --abort or git rebase --abort is there. All of this agrees with lesson 3.9 and fact 48. https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection: matched. The bypass reasons and their closed or open alerts, user-level protection on by default for public repos, repository-level protection needing Secret Protection and being off by default, the REST API and MCP server coverage, and AI-detected secrets in public preview all agree with the lesson. One wording nuance about 'Exemption from push protection' is listed as Minor item 1. https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners: matched. The three locations with first found used, the base-branch rule, last matching pattern wins, explicit write access, no requests on drafts, the 3 MB limit with no load above it, invalid lines skipped, the unsupported \\#, ! and [ ] features, case-sensitive paths, and one owner's approval being enough all agree with lesson 3.14 and facts 84 and 85.

### Open items

1. [Minor] lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/lesson.md — Section 3.15, push protection paragraph, sentence 'The privileges are called "Bypass privileges" or "Exemption from push protection".': This reads as if the two names were synonyms for one privilege. The about-push-protection page describes two separate privileges. "Bypass privileges" lets an actor bypass push protection and approve other people's bypass requests. "Exemption from push protection" lets an actor push commits without push protection running at all. resources.md fact 82 uses the same blurred wording. FIX: Rewrite it as two privileges: "Bypass privileges" (bypass, and review or approve others' bypass requests) and "Exemption from push protection" (push without triggering push protection). Make the same change in resources.md fact 82.
2. [Minor] lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/rubric.md — Quality items, lines 44 and 48 ('(Part 2) You looked at git log HEAD..origin/<branch>...' and '(Part 2) You set pull.rebase...'): Both items are tagged "(Part 2)", but Exercise Part 2 (the release drill) has no fetch or pull step, so a learner cannot earn either item from that exercise. The habits are practised in lab Steps 21 and 22. FIX: Either add a short fetch-and-inspect step to Exercise Part 2 requirement 5, for example run git fetch and git log HEAD..origin/main before the rebase, or change the tag on these two items to "(Lab Part D)".

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/resources.md. It now has 59 new key facts (38-96) in subsections 1.A-1.H, each marked "(added 2026-11, deepening)". I also added setup facts, reference samples D-F, 9 resource rows, and maturity, team-advice and could-not-verify notes. I updated two old "could not verify" lines that are now sourced.

Audit bullets:
- Merging a PR (merge/squash/rebase, gh pr merge): VERIFIED (merge queue not covered by the page).
- git rebase and force-with-lease: VERIFIED. The page calls the bare force-with-lease forms "experimental".
- fetch, pull, tracking branches: VERIFIED. The git-pull page contradicts itself on the default.
- git stash: VERIFIED.
- cherry-pick, tags, semver, bisect: VERIFIED. Whether tags are pushed by default is unconfirmed; only `--tags` is sourced.
- Leaked secret removal and push protection: PARTLY VERIFIED. Scanner tools such as gitleaks were not opened.
- Reviewing a PR and CODEOWNERS: VERIFIED.
- Commit conventions, trunk-based vs feature-branch: PARTLY VERIFIED. Both come from community sites, and neither gives a branch-length number.
- Git internals (objects, refs, detached HEAD): VERIFIED. The tag object type was not defined on the page read.
- Shallow: --set-upstream and fetch/pull are now sourced, as are the merge button and PR habits: VERIFIED.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/. Every DEPTH_AUDIT 13.1 bullet is now covered from resources.md facts 38-96. Additions sit in sections 3.9-3.15, the internals subsection of section 4, Parts 5-6 in section 5, and sections 6-10. Headings are marked "(added 2026-11, deepening)".

I replaced the "not covered" statements for stash, `--set-upstream`, `HEAD` and merging a PR.

Still not covered, because resources.md lacks it:
- merge queue and required-checks pages
- the true `git pull` default
- the literal "[rejected]" text
- whether plain `git push` sends tags
- the install route for `git-filter-repo`

Notes:
- Grep was disabled, so I read DEPTH_AUDIT by line offset. I did not read the 13.1 rows of CODE_CHECK.md.
- code-check.md showed no defect in my files. Its one text mismatch is in debug.md, which I did not touch: Case 2's error is `IndentationError`, not `SyntaxError`.
- None of the new code was run. The Part 5 and 6 scaffolding (`check.sh`, `<good-commit>`) is ours.
- Practice Builder: Practice set for 13.1 deepened; edited in place in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/. Not run.

- lab.md: Step 18 now uses `gh pr merge`; new Parts D–H (Steps 19–32).
- exercise.md: Part 2, a release drill with its own setup script.
- debug.md: Cases 4 (bisect exit 255) and 5 (detached HEAD) with setup script.
- solution.md, rubric.md: matching answers and items.
- quiz.md: Q11–17. interview.md: Q6–9 (senior).
- Code-check fix: Case 2 error is now `IndentationError`, in debug.md and solution.md.

Gaps:
- Grep was disabled, so I never read the DEPTH_AUDIT "13.1" section. I worked from the lesson's added sections 3.9–3.15 instead.
- I did not read curriculum/CODE_CHECK.md; only the folder's code-check.md.
- The lab uses `git clone`, `rev-parse`, `describe` and `log -1`, which resources.md does not cover. They are flagged in the lab.


- Status: PASS with minor items
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: https://docs.github.com/en/repositories/creating-and-managing-repositories/quickstart-for-repositories (matched: gh repo create --public/--private/--internal/--clone, git push --set-upstream origin HEAD); https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request (matched: all gh pr create flags, write access to the head or source branch, fork, two different branches); https://cli.github.com/manual/gh_auth_login (matched: browser login default, credential store with plain-text fallback, --with-token classic PAT scopes, GH_TOKEN for fine-grained tokens, -p ssh/https)

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/exercise.md — Requirement 10 (and Requirement 6 setup): A GitHub pull request needs `main` to exist on GitHub as well as the topic branch. The requirement says only 'push your add-discount branch'. `origin` already points to the local bare folder, and no second remote name is suggested. A learner can hit a 'remote origin already exists' error, or open a PR against a base that does not exist. FIX: Add one sentence. Use a second remote name (for example `github`) for the throwaway GitHub repository, and push both `main` and `add-discount` to it before opening the PR. Name `git remote add` as an allowed command.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/lab.md — Step 2 'Why': It says 'Git will not record a commit without a name and email'. resources.md fact 29 says only that every commit uses this information. The 'will not' claim is stronger than the source. FIX: Reword to 'Every commit records a name and email (resources.md fact 29)', and drop the claim that Git refuses.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/lab.md — Step 2 and Step 3 'Why' cross-references: Step 2 points to 'Lesson 3.2' for identity setup, but that material is in lesson section 5 (Before Part 1). Step 3 points to 'lesson 3.6' for .gitignore syntax, but it is in section 6 (Security). A learner who follows these references lands in the wrong place. FIX: Change the references to 'lesson section 5' and 'lesson section 6'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/quiz.md — Answer 3: It states flatly that the text between `<<<<<<< HEAD` and `=======` is 'your current branch's text'. The lesson (3.5) and resources.md fact 15 say the source page says only 'HEAD or base branch' and that this reading is the content team's. The quiz drops the hedge. FIX: Add '(the lesson's reading when you run git merge on your own branch; the GitHub page says HEAD or base branch)'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/interview.md — Question 2, strong-answer marker bullet: It says `<<<<<<< HEAD` is 'your branch' without the same hedge. This is the unsourced reading that the lesson flags as the content team's. FIX: Add 'when merging on your own branch (confirmed in the lab)'.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/resources.md with all 8 sections and 28 key facts. Could not verify: the official per-platform Git install commands, the gh install commands and current version, the exact "CONFLICT (content)" and "Automatic merge failed" message text, the GitHub docs on merging a PR (merge, squash, rebase) and branch protection, and the release date of Git 2.56.1. The Git install-page summary showed no commands, so the install commands in Setup are unconfirmed.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/lesson.md (Established; push/PR steps marked as needing learner approval; local-only route offered).
- Practice Builder: Wrote all seven files in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.1-git-and-pull-requests/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Missing from the brief, left out and listed in the lesson: `git config user.name/email`; `git remote add`, `git clone`, `git pull` (so Part 4 and the bare-repo route are incomplete shapes); merging a PR; `.gitignore` syntax; install commands; exact conflict message text; `HEAD~n` definition.

Unsure: whether the Part 1 `printf` sequence reproduces the docs' exact marker layout; the one-line `HEAD` reading is my wording. I also read curriculum/JD.md for the R4 quote.

Could not do or verify from the inputs:
- Nothing was run. The TOPICS.md "Notes for the content team" section was not read, because Bash was unavailable and I did not search for it another way. The only note applied was the local-only remote from resources.md.
- Commands the lesson deferred to the lab are marked unverified in the lab text: `git config user.name` and `user.email`, `git remote add`, `.gitignore` syntax, `gh repo create --clone` behaviour, merging a PR, and the exact conflict message.
- `git log --oneline` and `git -C` are used only to view output. The lesson does not cover them.
- review.md was left untouched.
