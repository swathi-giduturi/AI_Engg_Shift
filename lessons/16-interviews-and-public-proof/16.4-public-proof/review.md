# Review — 16.4 Public proof and technical presentation: publish one project or write-up, and present it

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 1
- Open items: 9 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 8 run, 8 passed, 0 reported failures before fixes; not run: Seven Python blocks were found under deepening headings; all seven ran offline with no LIVE blocks. The eight checks come from the seven blocks, with the reference repro_check.py run on both fixtures. The lab Step 16 client.py block was only compiled (py_compile), since it has no output of its own. Shell and YAML blocks in the deepening sections were not run, because they are outside the Python scope. No deepening Python block named as a failure in code-check.md was found, since that file lists no failures. Copies and results are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/16.4/, and the section "## Deepening run (2026-11-27)" was appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.4-public-proof/code-check.md.
- Links checked: https://homes.cs.washington.edu/~mernst/advice/giving-talk.html matched. Every quoted phrase is present, and the page says nothing about short talks or demos. The only mismatch is that the page does name its author, Michael Ernst. https://platform.claude.com/docs/en/api/rate-limits matched. The Start/Build/Scale caps ($500, $1,000, $200,000), the Console path and button labels, the 400 `invalid_request_error` message starts, the 429 `rate_limit_error` with `enforced_spend_limit_reached`, no retry-after, and resumption at 00:00 UTC on the 1st are all on the page. The page also has an Evaluation tier and an uncapped Custom tier, which the lesson leaves out. https://docs.github.com/en/actions/reference/security/secure-use matched: "Avoid using the pull_request_target...", "may have repository write access and access to referenced secrets", "must not explicitly check out untrusted code", read-only default GITHUB_TOKEN, and the intermediate env as "the preferred approach". The page also shows the `run:` lines that resources.md says were not captured. Also checked: choosealicense.com front page (three routes, no Apache-2.0) and the GPL-3.0 page both matched. The GPL-3.0 page's permissions list is missing from the lesson table.

### Open items

1. [Minor] lessons/16-interviews-and-public-proof/16.4-public-proof/lesson.md — Section 2 Prerequisites, and 3.11 / Part 4 / Part 5: The deepening relies on uv, pyproject.toml, pytest markers (-m "not live") and GitHub Actions workflows, but Section 2 still says "Nothing new is assumed beyond that" and lists only 13.1 and 1.6. Part 4 says only "Assumes uv is installed". uv and pyproject.toml are never defined in this lesson, and the lesson never shows how a test gets marked `live`. FIX: Add 1.1 (uv, pyproject.toml, pytest) and 13.2 (GitHub Actions) to the Section 2 list. In Part 5, add one line showing `@pytest.mark.live` on a real-model test and say where to register the marker. Or point to the 1.1 lesson where markers are taught.
2. [Minor] lessons/16-interviews-and-public-proof/16.4-public-proof/lesson.md — 3.10 licence table, GPL-3.0 Permissions cell; resources.md item 29: The GPL-3.0 Permissions cell says "See the page: includes a patent grant" instead of listing the permissions. The choosealicense GPL-3.0 page lists commercial use, distribution, modification, patent use and private use. Resources item 29 leaves these out too. FIX: Add the five permissions to resources.md item 29, and put them in the table cell as "Commercial use, distribution, modification, patent use, private use".
3. [Minor] lessons/16-interviews-and-public-proof/16.4-public-proof/resources.md — Items 60 and 62, and lesson.md Talk craft attribution: Both say the Washington page's author name is "not shown in the fetched text". The page names its author, Michael Ernst (first published January 2005, updated March 2022). FIX: Name the author as Michael Ernst in resources.md item 60 and in the lesson's Talk craft section. Keep the Columbia note as it is unless the author is confirmed on that page.
4. [Minor] lessons/16-interviews-and-public-proof/16.4-public-proof/resources.md — Reference code E, section 8 bullet, and lesson.md Part 6 last bullet: They say the `run:` lines of GitHub's intermediate-env example were not captured. The secure-use page does show them: `run: |` followed by `if [[ "$TITLE" =~ ^octocat ]]; then`. So the learner is told to write their own script when a documented one exists. FIX: Add the `run: |` and `if [[ "$TITLE" =~ ^octocat ]]; then ...` lines to reference E and to the Part 6 snippet, source the secure-use page, and remove the "not captured" caveats.
5. [Minor] lessons/16-interviews-and-public-proof/16.4-public-proof/lesson.md — 3.13, bullet "Each tier has a monthly cap": The rate-limits page puts caps on the Start, Build and Scale tiers only. It also describes an Evaluation tier for new organisations, with lower starting limits, and says the Custom tier has no monthly spend cap. Saying "each tier" overstates the page. FIX: Reword to "Each of the Start, Build and Scale tiers has a monthly cap". Add that new organisations may start in an Evaluation tier with lower limits, and that the Custom tier has no cap. Add both facts to resources.md item 45.
6. [Minor] lessons/16-interviews-and-public-proof/16.4-public-proof/debug.md — Opening paragraph ("There are 4 faults"): The deepening added a fourth fault (`uv sync --frozen` in ci.yml), so the debug task now has 4 faults. The topic standard is 3 real faults. The fourth also sits in a different file from the other three. FIX: Either keep 4 and record the deviation from the 3-fault standard in the topic's review notes, or move the `--frozen` fault into lab Step 17 or exercise Part C and keep debug.md at the original 3 script faults.
7. [Minor] lessons/16-interviews-and-public-proof/16.4-public-proof/lab.md — Step 13 and Step 19: Step 13 creates `talk.md` "outside the project" without saying which folder. At that point the working directory is `reviewer-test`. Step 19 then uses `~/lab-16-4/talk/`, which no step creates, and adds lines to `talk.md` again. FIX: In Step 13, say `~/lab-16-4/talk.md`. In Step 19, start with `mkdir -p ~/lab-16-4/talk && cd ~/lab-16-4/talk`.
8. [Minor] lessons/16-interviews-and-public-proof/16.4-public-proof/lab.md — Step 17, the answer list: The answer says "B has six faults", but item 6 lists two separate faults: the inline PR title, and `uv run pytest` with no `-m "not live"` and no USE_MOCK. A learner who finds seven will think they have miscounted. FIX: Say "seven faults" and split item 6 into two numbered items.
9. [Minor] lessons/16-interviews-and-public-proof/16.4-public-proof/rubric.md — Opening line: The opening says to use the rubric on publish_check.py (Part A) and the Part B folder. It does not mention repro_check.py (Part C), although M15 to M18 grade Part C. FIX: Change the opening to "publish_check.py (Part A), repro_check.py (Part C) and your Part B folder".

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.4-public-proof/resources.md. I added key facts 26-62 (subsections 1b-1g), setup facts, reference code D-H, versions, 8 resource rows, a maturity note, advice and could-not-verify items. Existing facts are unchanged. Every added heading carries "(added 2026-11, deepening)", except the new Setup facts, Versions and Resources headings, which use "added 2026-11 (deepening)" or "Added 2026-11-27 (deepening)" wording.

Audit bullets:
- Licence choice: VERIFIED (choosealicense.com pages for MIT, Apache-2.0 and GPL-3.0; the site does not recommend one for portfolios).
- Reproducibility (lockfile, Python version file, devcontainer): PARTLY VERIFIED. uv and devcontainer facts are sourced; the one-command run and mock mode have no official source, so they are team advice only.
- Public CI, badge, forks and secrets (pull_request vs pull_request_target): VERIFIED.
- Protecting a reviewer's spend: PARTLY VERIFIED. Anthropic spend-limit and error facts are sourced; a cost cap inside the project is team advice.
- Hygiene files (SECURITY.md, CONTRIBUTING.md, CODEOWNERS, templates, releases): VERIFIED. Private vulnerability reporting is not covered.
- Article route: PARTLY VERIFIED (Google "Documents" page, plus team advice).
- Presentation craft (slides, Q&A, timing, demo risk, audiences): PARTLY VERIFIED. Two university talk pages are sourced and disagree on pace (one slide per minute vs about two minutes per slide). Neither covers short talks or demos, and no source backs the 10-minute split.
- Distribution and portfolio: PARTLY VERIFIED. Pins, topics and profile README are sourced; whether pinned items must be public was not stated.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.4-public-proof/. Every audit bullet is now covered: licence choice, reproducibility, public CI and forks, reviewer spend, hygiene files, article route, talk craft, distribution. All new headings are tagged "(added 2026-11, deepening)". I added code Parts 4-7 and common mistakes 15-26. I added explain-it-back prompts 4-6 and the new sources. Old "not covered" statements are replaced.

code-check.md and CODE_CHECK.md: Grep was disabled, so I only read code-check.md. It reports no failures, so I changed nothing there.

Still unverified, and stated as such in the lesson:
- uv and gh install commands
- the `--locked` error text
- fork-approval rules
- whether pinned items must be public
- mock mode and Dockerfile patterns
- the Actions action versions (checkout@v6, setup-python@v5)

The 10-minute split stays our own advice.
- Practice Builder: Deepening done for 16.4 practice set, in /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.4-public-proof/. lesson.md and resources.md already held the deepening, so I only extended the practice files.

Edited:
- lab.md: Steps 14-20 (licence, uv lockfile, mock client and cap, workflow audit, hygiene files and badge, talk checker, spend-error classifier). Also fixed the Step 3 licence wording, which contradicted lesson 3.10.
- exercise.md: Part C, `repro_check.py` with fixtures.
- debug.md: fault 4, `uv sync --frozen` in a ci.yml.
- solution.md: Part C reference and fault 4 answer.
- rubric.md: must-haves M15-M20, quality items Q11-Q14, new gap bullets under all four headings.
- quiz.md: questions 11-16.
- interview.md: senior questions 6-10.

code-check.md showed no failures, so no fixes were needed.

Not done:
- I could not run any code, including the new samples.
- `Grep` was disabled, so I found the 16.4 audit entry by reading DEPTH_AUDIT.md.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 1
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 8 run, 8 passed, 0 reported failures before fixes; not run: Seven Python blocks were found under deepening headings; all seven ran offline with no LIVE blocks. The eight checks come from the seven blocks, with the reference repro_check.py run on both fixtures. The lab Step 16 client.py block was only compiled (py_compile), since it has no output of its own. Shell and YAML blocks in the deepening sections were not run, because they are outside the Python scope. No deepening Python block named as a failure in code-check.md was found, since that file lists no failures. Copies and results are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/16.4/, and the section "## Deepening run (2026-11-27)" was appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.4-public-proof/code-check.md.
- Links checked: https://platform.claude.com/docs/en/api/rate-limits — matched: tier caps $500/$1,000/$200,000; Console path and 'Adjust limit'/'Set limit'; HTTP 400 invalid_request_error and the 'You have reached your specified (workspace) API usage limits' message; HTTP 429 rate_limit_error with enforced_spend_limit_reached and no retry-after, resuming 00:00 UTC on the 1st; unset workspace limits match the organisation's. https://choosealicense.com/ — matched: the three routes and their wording; Apache is not mentioned on the front page. https://homes.cs.washington.edu/~mernst/advice/giving-talk.html — matched: one slide per minute, no outline slide, motivation first, do not end on future work, repeat the question, say 'I don't know', do not blather, practice audience under 10, videotape yourself, say every word. One mismatch: the page names its author (Michael Ernst), but the lesson says no author is shown.

### Open items

1. [Minor] resources.md and lesson.md — resources.md key fact 60; lesson.md section 6, 'Talk craft' (line 638) and the Washington source note: Both files say the Washington talk page shows no author name ('author name not shown in the fetched text'). The page I opened names its author as Michael Ernst, and the URL path is ~mernst. This describes the page wrongly. FIX: Replace the 'author name not shown' wording with 'by Michael Ernst' in resources.md item 60 and in the lesson's Washington attribution. The Columbia note can stay unless someone checks that page again.
2. [Minor] resources.md and lesson.md — resources.md section 7 'Talk craft' bullet ('about 8 to 10 slides'); lesson.md section 10 'Not verified' bullet ('the slide count of 8 to 10'): The new lesson text in section 6 changes the guidance to a range of 5 to 10 slides, taken from the two talk pages (one slide per minute at Washington, about two minutes per slide at Columbia). The cheatsheet, interview and lab talk_budget.py use 5 to 10 as well. resources.md section 7 and the lesson's sources section still give 8 to 10 as the team's figure, so old and new text disagree. FIX: Change resources.md section 7 to 'about 5 to 10 slides (sources disagree on pace; 8 to 10 is the fast end)'. Reword the lesson's section 10 bullet the same way.
3. [Minor] lab.md — Step 17, 'B has six faults' list, item 6: Item 6 holds two separate faults: the PR title pasted inline into a run script, and `uv run pytest` run with no `-m "not live"` and no USE_MOCK. So the list really has seven faults, which can confuse a learner checking their own count. FIX: Say 'seven faults' and split item 6 into 6 (inline untrusted input) and 7 (live tests can run because there is no marker filter or USE_MOCK).
4. [Minor] lesson.md — Section 3.13 'Protecting spend', the bullet on workspace limits: The rate-limits page also says a spend limit on the default workspace 'might not count or stop some usage' (Console playground, Managed Agents, Claude Code or Desktop signed in with a Console account), and that the organisation limit covers that usage. The lesson tells learners to rely on Console limits but leaves out this limit of the control. FIX: Add one sentence that cites the rate-limits page: a default-workspace spend limit may not stop Console or Claude Code usage, so set the organisation-level monthly limit. Add the matching fact to resources.md section 1e.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.4-public-proof/resources.md. I added key facts 26-62 (subsections 1b-1g), setup facts, reference code D-H, versions, 8 resource rows, a maturity note, advice and could-not-verify items. Existing facts are unchanged. Every added heading carries "(added 2026-11, deepening)", except the new Setup facts, Versions and Resources headings, which use "added 2026-11 (deepening)" or "Added 2026-11-27 (deepening)" wording.

Audit bullets:
- Licence choice: VERIFIED (choosealicense.com pages for MIT, Apache-2.0 and GPL-3.0; the site does not recommend one for portfolios).
- Reproducibility (lockfile, Python version file, devcontainer): PARTLY VERIFIED. uv and devcontainer facts are sourced; the one-command run and mock mode have no official source, so they are team advice only.
- Public CI, badge, forks and secrets (pull_request vs pull_request_target): VERIFIED.
- Protecting a reviewer's spend: PARTLY VERIFIED. Anthropic spend-limit and error facts are sourced; a cost cap inside the project is team advice.
- Hygiene files (SECURITY.md, CONTRIBUTING.md, CODEOWNERS, templates, releases): VERIFIED. Private vulnerability reporting is not covered.
- Article route: PARTLY VERIFIED (Google "Documents" page, plus team advice).
- Presentation craft (slides, Q&A, timing, demo risk, audiences): PARTLY VERIFIED. Two university talk pages are sourced and disagree on pace (one slide per minute vs about two minutes per slide). Neither covers short talks or demos, and no source backs the 10-minute split.
- Distribution and portfolio: PARTLY VERIFIED. Pins, topics and profile README are sourced; whether pinned items must be public was not stated.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.4-public-proof/. Every audit bullet is now covered: licence choice, reproducibility, public CI and forks, reviewer spend, hygiene files, article route, talk craft, distribution. All new headings are tagged "(added 2026-11, deepening)". I added code Parts 4-7 and common mistakes 15-26. I added explain-it-back prompts 4-6 and the new sources. Old "not covered" statements are replaced.

code-check.md and CODE_CHECK.md: Grep was disabled, so I only read code-check.md. It reports no failures, so I changed nothing there.

Still unverified, and stated as such in the lesson:
- uv and gh install commands
- the `--locked` error text
- fork-approval rules
- whether pinned items must be public
- mock mode and Dockerfile patterns
- the Actions action versions (checkout@v6, setup-python@v5)

The 10-minute split stays our own advice.
- Practice Builder: Deepening done for 16.4 practice set, in /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.4-public-proof/. lesson.md and resources.md already held the deepening, so I only extended the practice files.

Edited:
- lab.md: Steps 14-20 (licence, uv lockfile, mock client and cap, workflow audit, hygiene files and badge, talk checker, spend-error classifier). Also fixed the Step 3 licence wording, which contradicted lesson 3.10.
- exercise.md: Part C, `repro_check.py` with fixtures.
- debug.md: fault 4, `uv sync --frozen` in a ci.yml.
- solution.md: Part C reference and fault 4 answer.
- rubric.md: must-haves M15-M20, quality items Q11-Q14, new gap bullets under all four headings.
- quiz.md: questions 11-16.
- interview.md: senior questions 6-10.

code-check.md showed no failures, so no fixes were needed.

Not done:
- I could not run any code, including the new samples.
- `Grep` was disabled, so I found the 16.4 audit entry by reading DEPTH_AUDIT.md.


- Status: PASS with minor items
- Review rounds: 1
- Open items: 10 (Blockers: 0)
- Links checked by reviewer: https://github.com/gitleaks/gitleaks matched (detect deprecated in v8.19.0, exit codes 0/1/126, rev v8.24.2, SKIP=gitleaks, brew and docker installs; the page's 'feature complete' notice is not in the lesson). https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning matched (free on public repos, 'rotate the affected credential immediately'). https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository matched (rotate first, git-filter-repo 2.47, other users' clones, prevention list). I also opened and matched the visibility, push-protection (audit-log detail not confirmed), gh repo create, supported-patterns (Anthropic rows) and about-READMEs pages.

## Open items

1. [Should fix] lesson.md — Section 5 Part 1 (and lab.md Step 11, solution.md debug fix) versus Section 6 'If a secret gets out anyway': The sample creates the remote with `--remote=upstream`, so the repo has no remote called `origin`. Section 6 then tells the learner to run `git push --force --mirror origin`, which would fail on a repo made by this lesson's own command. The names are inconsistent. FIX: Either use `--remote=origin` in the sample, lab and debug fix (the docs example uses `upstream`, so note that this is a deliberate change), or add a line saying to replace `origin` with the remote name the repo actually has.
2. [Should fix] resources.md / lesson.md — resources.md fact 15; lesson.md Section 6 'When push protection blocks you': Fact 15 says each bypass 'creates an alert and an audit log entry'. The push-protection page as I fetched it says the first two reasons create closed alerts and 'I'll fix it later' creates an open alert. It does not mention an audit log entry in my summary. The lesson repeats the claim. FIX: Reword to the page's wording: 'It's used in tests' and 'It's a false positive' create closed alerts, 'I'll fix it later' creates an open alert. Drop the audit-log claim unless a page quote supports it.
3. [Should fix] resources.md / lesson.md — resources.md section 5 (gitleaks row) and section 4 Versions; lesson.md Part 2: The gitleaks README now carries a notice that gitleaks is 'feature complete', gets security patches only, and the maintainer is shifting to Betterleaks. Neither file mentions this. The pinned `rev: v8.24.2` is likely stale. A learner relying on the tool for a safety step should be told its maintenance status. FIX: Add one sentence to resources.md section 4 and to lesson.md Part 2 stating the maintenance notice, and label the tool as Established but in maintenance mode.
4. [Minor] resources.md — Key fact 21: The claim that `gitleaks git -v` 'scans the current directory when no path is given' was not confirmed by the page summary I fetched. The lesson also leans on it and admits it does not know whether the short form covers all branches. FIX: In the lab, add a step that confirms the scan covers the intended branch (for example, show the finding from a commit on a second branch), or mark the claim 'as returned by fetch tool, not confirmed on re-read'.
5. [Minor] lab.md — Step 8: The lab expects `gitleaks-report.json` to exist after a clean scan (exit 0). No source in resources.md says gitleaks writes a report file when nothing is found. FIX: Say 'if the file is not listed, that is an observation to note, not a failure', or run the report step on the Step 6 repo that has a finding.
6. [Minor] lesson.md — Section 2 Prerequisites and Section 3.9: The lesson relies on 10.6 (approval gate), 1.6 and 13.2 by name, but the only listed prerequisite is 14.3. The 14.3 row's own prerequisite chain is not shown, so the learner may not have these. FIX: Add a line that the 10.6 reference is only an analogy and is not needed to complete the lab. Otherwise confirm 10.6 and 13.2 sit upstream of 14.3 in TOPICS.md.
7. [Minor] lesson.md — Section 3.4, sentence 'Secret scanning on a public repository runs after the repository is public': This is the team's inference, not a quoted statement in resources.md, and it is not labelled as team advice at that point. FIX: Add '(content team conclusion)' after the sentence, as the lesson does elsewhere.
8. [Minor] exercise.md — Part B: Part B needs the learner's real 14.3 Project 2, and there is no fallback if that project is not in a usable state. The lab uses a synthetic project, but the exercise does not point to it. FIX: Add one line: if 14.3 output is unusable, run Part B on the lab's `demo-greeter-fresh` project with invented results.
9. [Minor] lesson.md / lab.md / exercise.md — Article route: The outcome allows 'repository or article', but no practice step covers writing or publishing an article. The article shape appears only as one paragraph. The lesson says article-platform steps are not in the brief. FIX: Add an optional exercise item: write the article draft from the README facts (thesis, one diagram, result table, what failed) and stop at the same approval gate.
10. [Minor] lesson.md — Section 3.2 table: The visibility page also lists 'The repository will automatically gain access to GitHub Advanced Security features'. The lesson table and lab Step 12 list six effects and skip this one. FIX: Add it as a seventh row, or state that the lesson lists only the six that matter most.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.4-public-proof/resources.md with all 8 sections and 25 key facts. Could not verify: talk-giving advice (Peyton Jones PDFs unreadable, so no talk guidance is attributed to a source; the 10-minute talk shape is in the team-advice section). Also unopened: gh install page and pre-commit.com. The 14.3 lesson.md did not exist, so the brief relies on the TOPICS.md row. Some GitHub doc URLs returned 404, and the working paths were used instead.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.4-public-proof/lesson.md

Missing from brief: sourced talk-giving guidance (talk shape is labelled team advice); `gh` and pre-commit install steps; 14.3 output names; licence-choice guidance; article-platform steps; employer/legal publishing rules.

Unsure: whether shortened `gitleaks git -v` (brief dropped `--log-opts="--all"`) covers all branches; adding `--push` to the docs `gh repo create` example (documented flag, untested combination); `git init`/fresh-repo steps rest on team advice only. I read curriculum/JD.md to quote R9 and P7.

- Practice Builder: Wrote lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.4-public-proof/.

- The exercise builds a stdlib `publish_check.py` that never publishes and has an approval gate, plus a Part B on the learner's own Project 2.
- The debug task is a dry-run-default `prepare_publish.sh` with 3 faults: `git add .`, a misread gitleaks exit code, and `--public`.
- No model calls and no cost. The TOPICS.md notes for 16.4 (approval gate) are applied.

Not done or unverified:
- Nothing was run.
- The 14.3 file names are unknown, so Part B is generic.
- `gh`, `pre-commit` and Docker install steps are only referenced, not detailed.
- The lab's fake-key scan may or may not be flagged by gitleaks; the lab covers both outcomes.
