# 16.4 Quiz — self-check

Sixteen questions, easy to hard. Questions 1 to 10 are the original set. Questions 11 to 16 were added 2026-11 (deepening). Answer on paper first, then check the answers at the end. Questions 9, 10, 15 and 16 are scenario questions.

---

**1.** Name three effects of changing a repository from private to public, using GitHub's list.

**2.** What is a fork, and why does it matter when you publish a secret by mistake?

**3.** What do gitleaks exit codes `0`, `1` and `126` mean?

**4.** Which command should you use to scan, `gitleaks git` or `gitleaks detect`, and why?

**5.** Without a licence file, what may other people do with your public code?

**6.** In which three places does GitHub look for a README, and which wins if there are several?

**7.** What is the "curse of knowledge", and how does the reviewer test help with it?

**8.** The lesson's example creates the repository with `gh repo create my-project --private --source=. --remote=upstream --push`. Why is `--public` left out, and where does the visibility change happen instead?

**9.** Scenario. Two months ago you committed an API key and deleted it the next day. You are about to make the repository public. gitleaks reports a finding in an old commit. Give the actions in order, and say why rotation is first.

**10.** Scenario. Your gitleaks scan exits `0`, GitHub secret scanning is free on public repositories, and push protection is on. A colleague says "so the manual search is a waste of time". Give two separate reasons they are wrong. Then say what you do if you are unsure whether your employer allows you to publish the project.

**11.** (Added 2026-11, deepening) Compare MIT and Apache-2.0 on patents and on conditions. Which would you choose by default for a portfolio repository, and when would you switch?

**12.** (Added 2026-11) What is the difference between `uv sync --locked` and `uv sync --frozen`? Which belongs in CI, and what makes a lockfile out of date?

**13.** (Added 2026-11) A stranger opens a pull request from a fork of your public repository. Which secrets does the `pull_request` workflow receive, what can the `GITHUB_TOKEN` do, and why is `pull_request_target` risky?

**14.** (Added 2026-11) What two different errors can you see when a spend limit stops your calls? Give status, error type and one detail of each, and say which one automatic retries cannot fix and why.

**15.** (Added 2026-11) Scenario. Your CI badge is red with a "no status" look, and the URL is `.../actions/workflows/.github/workflows/ci.yml/badge.svg`. Say what is wrong, and give two other conditions from the docs that affect a badge.

**16.** (Added 2026-11) Scenario. Your talk is tomorrow. The Washington page says about one slide per minute and the Columbia page says roughly two minutes per slide. How many slides do you plan, what do you open and close with, and what do you do if the live demo fails?

---

## Answers

**1.** Any three of: the code is visible to everyone who can visit GitHub.com; anyone can fork the repository; Actions history and logs become visible to everyone; stars and watchers are erased; your changes are published as activity; all push rulesets are disabled.

**2.** A fork is another person's own copy of your repository on GitHub. You do not control it. GitHub says you cannot remove sensitive data from other users' clones, so a leaked key cannot be fully taken back, and the only action that works on copies you cannot reach is rotating the key.

**3.** `0` means no leaks. `1` means leaks or an error, so read the output. `126` means an unknown flag.

**4.** `gitleaks git`. `detect` was deprecated in v8.19.0.

**5.** Default copyright applies. You keep all rights, and others cannot copy, distribute or make derivative works. Being visible or forkable on GitHub does not give them permission to use, change or share the software. You may also state in the README that no licence is offered.

**6.** The hidden `.github` directory, the repository root, and `docs`. The order of precedence is `.github`, then root, then `docs`.

**7.** Experts forget what novices do not know, so their explanations skip steps or rely on unstated context. In the reviewer test you clone into an empty folder and follow only the README. Every place you get stuck is something you know and forgot to write. You fix the README, not your memory.

**8.** Private first gives you a place to run the checklist and reviewer test before anyone can see the work, and a point where you decide. Visibility is changed by hand in the browser (Settings, Danger Zone, Change visibility), only after you say "approve".

**9.** Rotate the key first, so it can no longer be used for access. Then publish from a fresh repository with a new `git init` and only the files you want, or, if the old data must be removed, rewrite history with `git-filter-repo` (2.47 or later), force push, and contact GitHub Support. Rotation comes first because rewriting history cannot reach other people's clones, and a rotated key is useless to anyone who has a copy. Rewriting while the key still works is the common mistake. After the fix, run the scan again and complete the checklist.

**10.** Any two of: scanners match known secret formats and do not know that an employer's name, a hostname, a real ticket number or personal data is private; secret scanning on a public repository runs after it is public, so the secret is already visible; push protection by user applies only on GitHub.com and to public repositories, so it will not help during a private push; the gitleaks scan is only as good as its rules and an invented value may not match. If unsure about employer rules, do not publish. Ask first. The answer at the gate is "no". The article route, written with invented examples, may still be open.

**11.** (Added 2026-11) Both are permissive. MIT lists no patent grant and has one condition, licence and copyright notice. Apache-2.0 has an express patent grant from contributors, conditions of licence and copyright notice plus "state changes", and under its section 3 patent licences granted to a user end if that user sues alleging the Work infringes. Default is MIT because it is simple and widely recognised. Switch to Apache-2.0 if you want the explicit patent grant. GPL-3.0 only if you want derived works to stay open. The pages state terms and do not recommend a licence for portfolios, so this is our reading, and not legal advice.

**12.** (Added 2026-11) `--locked` verifies that the lockfile matches the project metadata without changing it, and raises an error if it is out of date (`uv lock --check` is equivalent). `--frozen` uses the lockfile without checking that it is current. Use `--locked` in CI and in the reviewer test, so a stale lockfile fails. A lockfile is out of date when project metadata changes, such as a new dependency or changed constraint, not when new package versions are released. The error text is not documented, so do not match on it.

**13.** (Added 2026-11) Apart from `GITHUB_TOKEN`, no secrets are passed to the runner for a workflow triggered from a fork. For `pull_request` from a fork the `GITHUB_TOKEN` is read-only. The run may also wait for approval from a maintainer with write access (configurable; which contributors need it was not defined in the page read). `pull_request_target` runs in the context of the base repository's default branch and may have write access and access to secrets, so running or checking out the pull request's untrusted code there can lead to cache poisoning, unintended write access or exposed secrets. Avoid it unless necessary.

**14.** (Added 2026-11) A limit you set returns HTTP 400, `invalid_request_error`, with a message starting `You have reached your specified API usage limits` (workspace: `... specified workspace API usage limits`). The tier cap returns HTTP 429, `rate_limit_error`, with `error.details.error_code` `enforced_spend_limit_reached`. The tier cap response has no `retry-after` header, so the SDK's automatic retries fail until access resumes at 00:00 UTC on the first of next month.

**15.** (Added 2026-11) The URL uses the full path. The badge URL needs only the workflow file name, for example `ci.yml`. Other conditions: by default it shows the default branch (and if there are no runs there, the latest run on any branch), `?branch=` and `?event=push` filter it, and badges for private repositories cannot be accessed externally. Add the badge only when the run is green.

**16.** (Added 2026-11) Treat the two pages as a range of one to two minutes per slide, so about 5 to 10 slides for 10 minutes. A 3-minute demo counts as one long slide. Time a rehearsal and let that decide. Open with motivation and an example, not an outline slide. End on the summary slide, which also stays up during questions, and not on future work. If the live demo fails, switch to the recorded fallback demo and use the backup copy of the slides. If a question stumps you, repeat it, and say "I don't know" rather than inventing an answer.
