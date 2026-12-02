# Resource brief: 16.4 Public proof and technical presentation

Outcome: one public repository or article that a reviewer can read and run, and a 10-minute presentation of it. The learner approves before anything is published. Prerequisite: 14.3 (Project 2 prove and document; no 14.3 lesson.md existed when this brief was built, so it relies on the TOPICS.md row). JD: R9, P7. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed summary, not raw text. Quotes below are as returned by that tool.

## 1. Key facts

1. Making a repository public: open the repository, Settings, then in the "Danger Zone" click "Change visibility", select the public option, confirm the repository, acknowledge the listed effects, click "Make this repository public". https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility
2. Effects of going public, from the page: "The code will be visible to everyone who can visit GitHub.com." "Anyone can fork your repository." "Actions history and logs will be visible to everyone." "Stars and watchers for this repository will be erased." "Your changes will be published as activity." "All push rulesets will be disabled." Private forks are detached into standalone private repositories. https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility
3. That visibility page has no specific warning about secrets. Review code AND history before publishing is our conclusion (see section 7). https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility
4. `gh repo create` syntax is `gh repo create [<name>] [flags]`. Non-interactive creation needs a name plus one of `--public`, `--private` or `--internal`. https://cli.github.com/manual/gh_repo_create
5. Relevant `gh repo create` flags: `--public` (make the new repository public), `--private`, `--source <string>` / `-s` (path to local repository to use as source), `--remote <string>` / `-r` (remote name), `--push` (push local commits to the new repository), `--license <string>` / `-l` (open source license; list keywords with `gh repo license list`), `--gitignore <string>` / `-g`. With `--source`, the repository name defaults to the source directory's name. https://cli.github.com/manual/gh_repo_create
6. Doc example for creating from the current directory: `gh repo create my-project --private --source=. --remote=upstream`. Creating private first is a safe pattern, then change visibility after review (our suggestion, section 7). https://cli.github.com/manual/gh_repo_create
7. GitHub displays a README found in the hidden `.github` directory, the repository root, or `docs`. If there are several, precedence is `.github`, then root, then `docs`. https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes
8. A README should say: what the project does and why it is useful, how users can get started, where users can get help, who maintains and contributes. Longer documentation belongs in a wiki. https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes
9. README links: relative links resolve from the current file; a link starting with `/` resolves from the repository root; `./` and `../` work. Relative links are preferred because absolute links may not work in clones. Link text must be on a single line. Content beyond 500 KiB is truncated on GitHub. https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes
10. README section advice (makeareadme.com, community source): Name, Description, Badges, Visuals (screenshots or a short GIF; ttygif or Asciinema), Installation ("Listing specific steps helps remove ambiguity"), Usage (examples with expected output), Support, Roadmap, Contributing (document setup steps, required environment variables, lint and test commands), License. https://www.makeareadme.com/
11. Without a license, "default copyright laws apply": the owner keeps all rights and others cannot copy, distribute or make derivative works. "You're under no obligation to choose a license." https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository
12. License file name is usually `LICENSE.txt` (alternatives `LICENSE.md`, `LICENSE.rst`) at the repository root. "The license picker is only available when you create a new project on GitHub"; otherwise add the file manually in the browser. https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository
13. choosealicense.com: code with no license is "under exclusive copyright by default"; being viewable or forkable on GitHub "does not imply that you are permitted to use, modify, or share the software for any purpose." Authors can say in the README that no license is offered. https://choosealicense.com/no-permission/
14. Push protection blocks hardcoded credentials before they reach a repository. User push protection is on by default, applies only on GitHub.com, and stops you pushing secrets to public repositories. Repository push protection is off by default and needs GitHub Secret Protection. https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection
15. When push protection blocks a push you must review the flagged code, remove the sensitive content, and push again. Bypass reasons offered: "It's used in tests", "It's a false positive", "I'll fix it later"; each bypass creates an alert and an audit log entry. https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection
16. Secret scanning "runs automatically for free" on public repositories. For a found secret, the docs advise to "rotate the affected credential immediately". https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning
17. GitHub's supported patterns list includes an Anthropic row: "Anthropic API Key" (secret type `anthropic_api_key`) with partner, user alert, push protection and validity check all ticked. Other Anthropic patterns listed: Admin API Key, Service Account API Key, Session ID, User API Key. https://docs.github.com/en/code-security/secret-scanning/introduction/supported-secret-scanning-patterns
18. If a credential leaked: first revoke or rotate it; once rotated "it can no longer be used for access" and rewriting history may be unnecessary. https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
19. Removing data from history: install `git-filter-repo` 2.47 or later, then `git-filter-repo --sensitive-data-removal --invert-paths --path PATH-TO-YOUR-FILE-WITH-SENSITIVE-DATA`, then `git push --force --mirror origin`, then contact GitHub Support. Warnings: "You cannot remove sensitive data from other users' clones of your repository." An old clone pushed back can restore the data. https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
20. Prevention list from the same page: add sensitive files to `.gitignore`, do not hardcode secrets, use a pre-commit hook such as gitleaks or git-secrets, avoid `git add .` and `git commit -a`, enable push protection. https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
21. gitleaks: scan a repo with `gitleaks git -v` (scans the current directory when no path is given); save a report with `gitleaks git --report-path gitleaks-report.json`. `detect` was deprecated in v8.19.0, so use `git`. Exit codes: `0` no leaks, `1` leaks or an error, `126` unknown flag. https://github.com/gitleaks/gitleaks
22. gitleaks pre-commit: add to `.pre-commit-config.yaml` a repo `https://github.com/gitleaks/gitleaks` with `rev: v8.24.2` and hook `id: gitleaks`, then run `pre-commit install`. Skip once with `SKIP=gitleaks git commit -m "..."`. https://github.com/gitleaks/gitleaks
23. Technical writing starts from the audience: write a short audience analysis naming roles and each group's "proximity to the knowledge"; list the tasks readers must be able to perform; explain more than you think necessary; prefer simple words; avoid idioms. https://developers.google.com/tech-writing/one/audience
24. "Curse of knowledge": experts forget what novices do not know, so explanations skip steps or rely on unstated context. https://developers.google.com/tech-writing/one/audience
25. Good documentation supplies the knowledge the audience needs "minus what they already have": include what readers lack, leave out what they know (summary of the page's core idea). https://developers.google.com/tech-writing/one/audience

### 1b. Choosing a licence (added 2026-11, deepening)

26. choosealicense.com's front page gives three routes: working in a community, use that community's licence; wanting something simple and permissive, MIT ("short and to the point", lets people "do almost anything they want with your project, like making and distributing closed source versions"); caring about sharing improvements, GNU GPLv3 ("except distributing closed source versions"). The front page does not mention Apache-2.0. https://choosealicense.com/
27. MIT: permissions commercial use, distribution, modification, private use; condition "License and copyright notice"; limitations liability, warranty. No patent grant is listed. https://choosealicense.com/licenses/mit/
28. Apache-2.0: permissive; permissions commercial use, distribution, modification, patent use, private use; conditions "License and copyright notice" and "State changes"; limitations liability, trademark use, warranty. "Contributors provide an express grant of patent rights." Section 3: patent licences granted to a user end if that user starts patent litigation alleging the Work infringes. https://choosealicense.com/licenses/apache-2.0/
29. GPL-3.0: strong copyleft; conditions "Disclose source", "License and copyright notice", "Same license", "State changes"; larger works using it must be under the same licence; includes patent grant; limitations liability, warranty. https://choosealicense.com/licenses/gpl-3.0/
30. Licence choice (decision rule from the above, our reading, see section 7): for a portfolio repo that reviewers should freely read, run and reuse, MIT or Apache-2.0 are the two permissive options; GPL forces derived works to stay open. The pages state licence terms; they do not recommend one for portfolios. https://choosealicense.com/

### 1c. Reproducibility: lockfile, Python version, devcontainer (added 2026-11, deepening)

31. `uv.lock` is created next to `pyproject.toml` and records exact resolved versions. "This file should be checked into version control, allowing for consistent and reproducible installations across machines." The `.venv` directory should not be committed (uv excludes it from git automatically). https://docs.astral.sh/uv/concepts/projects/layout/
32. `uv run` locks and syncs the project before running the command (`--no-sync` skips the sync). `uv sync` is exact by default (removes packages not selected). https://docs.astral.sh/uv/concepts/projects/sync/
33. `--locked`: verifies the lockfile matches project metadata without changing it; "If the lockfile is not up-to-date, uv will raise an error instead of updating the lockfile" (`uv lock --check` is equivalent). `--frozen`: use the lockfile without checking it is current. The page did not give exact error text. A lockfile is out of date when project metadata changes (new dependency, changed constraint), not when new package versions release. https://docs.astral.sh/uv/concepts/projects/sync/
34. `.python-version` sets a default Python version request; `uv python pin` creates it in the current directory; uv searches the working directory and parents, not beyond project or workspace boundaries; `uv python install` with no version installs the one in the file; the file takes precedence over `requires-python`; docs recommend a version number in the file for compatibility with other tools. https://docs.astral.sh/uv/concepts/python-versions/
35. Dev container: usual location `.devcontainer/devcontainer.json` (or `.devcontainer.json` at the root). Minimal config uses the `image` property. Codespaces falls back to a default image if there is no config. https://docs.github.com/en/codespaces/setting-up-your-project-for-codespaces/adding-a-dev-container-configuration/introduction-to-dev-containers
36. `devcontainer.json` properties: `image` ("The name of an image in a container registry"); `postCreateCommand` runs last of three commands finalising setup, once the container is first assigned to a user; `containerEnv` sets container-wide env vars, static, change needs a rebuild; `remoteEnv` sets env vars for the tool's processes and can change without a rebuild. The page documents no `secrets` property. https://containers.dev/implementors/json_reference/
37. Mock mode, one-command run, Dockerfile route: no official source states a pattern for agent projects. Our advice only (section 7). Source search found none.

### 1d. Public CI, badge, forks and secrets (added 2026-11, deepening)

38. Badge URL: `https://github.com/OWNER/REPOSITORY/actions/workflows/WORKFLOW-FILE/badge.svg`, where `WORKFLOW-FILE` is the file name (such as `main.yml`), not the full path. `?branch=BRANCH-NAME` and `?event=push` filter. By default it shows the default branch; with no runs there it shows the latest run on any branch. Badges for private repositories cannot be accessed externally. UI route: Actions tab, workflow, options menu, "Create status badge". https://docs.github.com/en/actions/how-tos/monitor-workflows/add-a-status-badge
39. "With the exception of `GITHUB_TOKEN`, secrets are not passed to the runner when a workflow is triggered from a forked repository." https://docs.github.com/en/actions/security-guides/using-secrets-in-github-actions
40. For `pull_request` from a fork, "The `GITHUB_TOKEN` has read-only permissions in pull requests from forked repositories." https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
41. `pull_request_target` runs in the context of the default branch of the base repository, which "prevents execution of unsafe code from the head of the pull request". Useful for labelling or commenting on fork PRs. Running untrusted PR code on it "may lead to security vulnerabilities" (cache poisoning, unintended write access or secrets). https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
42. Security page: "Avoid using the `pull_request_target` workflow trigger if it's not necessary." `pull_request_target` and `workflow_run` workflows "may have repository write access and access to referenced secrets" and "must not explicitly check out untrusted code, including from pull request forks." https://docs.github.com/en/actions/reference/security/secure-use
43. Same page: set the default `GITHUB_TOKEN` permission to read-only for repository contents and raise it per job. For untrusted input such as `github.event.pull_request.title`, pass it through an intermediate environment variable (`env:`) rather than inline in a `run` script; the page calls this "the preferred approach". https://docs.github.com/en/actions/reference/security/secure-use
44. Workflow runs from fork pull requests "may require manual approval from a maintainer with write access"; configurable at repository, organisation or enterprise level. The page did not define exactly which contributors need approval. https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-workflow-runs/approving-workflow-runs-from-public-forks

### 1e. Protecting a reviewer's (and your) spend (added 2026-11, deepening)

45. Anthropic limits are of two kinds: spend limits (maximum monthly cost) and rate limits. Each of the Start, Build and Scale tiers has a monthly cap: $500, $1,000 and $200,000 USD. https://platform.claude.com/docs/en/api/rate-limits
46. You can set your own organisation spend limit below the tier cap at Console, Spend limits (`platform.claude.com/settings/spend-limits`): "Adjust limit" or "Set limit" next to "Monthly spend limit". It cannot exceed the tier cap. Workspaces can have their own spend limits; if unset they match the organisation's. https://platform.claude.com/docs/en/api/rate-limits
47. Hitting a limit you set returns HTTP 400, `invalid_request_error`, message starting `You have reached your specified API usage limits` (workspace: `You have reached your specified workspace API usage limits`). Hitting the tier cap returns HTTP 429, `rate_limit_error`, `error.details.error_code` `enforced_spend_limit_reached`, with no `retry-after` header, so SDK automatic retries fail until access resumes (00:00 UTC on the first of next month). https://platform.claude.com/docs/en/api/rate-limits
48. Setting organisation and workspace spend limits through the API (`POST /v1/organizations/spend_limits`, body `amount`, `scope`, `period` of `daily`, `monthly` or `weekly`) is "in an early access preview"; request access through the Anthropic account team. `amount` is in minor units ("50000" is $500.00). https://platform.claude.com/docs/en/api/beta/organization/spend_limits/set
49. Nothing in the Anthropic docs read protects a third party's key: a reviewer's own key and own spend limit are their controls. A cost cap inside the project (token or call budget, dry-run estimate) is our advice, section 7. https://platform.claude.com/docs/en/api/rate-limits

### 1f. Hygiene files, templates, releases (added 2026-11, deepening)

50. Supported community health files and locations: `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `SUPPORT.md`, `ACCESSIBILITY.md` in root, `.github` or `docs`; `FUNDING.yml` in `.github`; issue and PR templates plus `config.yml` in `.github/ISSUE_TEMPLATE`. https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/creating-a-default-community-health-file
51. CONTRIBUTING: filename not case sensitive; locations `.github`, root, `docs` (link chosen in that order); GitHub links to it when someone opens an issue or pull request. Suggested contents: steps for good issues and PRs, links to docs or a code of conduct, behaviour expectations. https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/setting-guidelines-for-repository-contributors
52. SECURITY.md: created from Security tab, "Security policy", "Start setup"; should add "information about supported versions of your project and how to report a vulnerability". The page does not cover private vulnerability reporting. https://docs.github.com/en/code-security/getting-started/adding-a-security-policy-to-your-repository
53. CODEOWNERS: file in `.github/`, root or `docs/` (first found in that order, per branch). Code owners are auto-requested for review on PRs touching their files; later matching lines win; owners need explicit write access; draft PRs do not trigger requests; file must be under 3 MB. https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners
54. Issue templates: default branch, `.github/ISSUE_TEMPLATE`; `.md` templates need `name:` and `about:` front matter, `.yml` issue forms need `name:` and `description:`. PR template: default branch, root, `docs` or `.github`. https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/about-issue-and-pull-request-templates
55. Releases: Releases page, "Draft a new release", choose or create a tag, "Generate release notes", optional "This is a pre-release"; CLI `gh release create TAG`. Without "Set as latest release" the latest label follows semantic versioning. https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository

### 1g. Article route, distribution, presentation craft (added 2026-11, deepening)

56. A good document starts by defining scope (and non-scope), names the audience, summarises key points at the start (assume readers may stop after the first paragraph), relates new ideas to familiar ones, and is organised around what readers need to do. https://developers.google.com/tech-writing/one/documents
57. Distribution: pin up to six repositories and gists combined via "Customize your pins" on your profile. https://docs.github.com/en/account-and-profile/how-tos/profile-customization/pinning-items-to-your-profile
58. Topics: lowercase letters, numbers and hyphens only; 50 characters or fewer each; at most 20 per repository; added via the gear icon next to "About". Topic names are public even on private repositories. https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics
59. Profile README: a public repository named exactly your username with a non-empty `README.md` in its root; it stops showing if you rename the account, make it private, or empty it. https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme
60. Talk advice, page "How to give a technical presentation" on homes.cs.washington.edu (author name not shown in the fetched text): "About one slide per minute is a good pace"; "Start your talk with motivation and examples"; "Never start your talk with an outline slide"; "Do not end the talk with future work"; "Do not try to fit too much material in a talk"; keep fonts large enough for the back of the room. https://homes.cs.washington.edu/~mernst/advice/giving-talk.html
61. Same page, questions: "it is a good idea to repeat the question"; "Be willing to answer a question with 'no' or 'I don't know'"; "You will get into more trouble if you blather on or you make up an answer on the fly." Rehearsal: "Always give at least one practice talk"; rehearse aloud saying "every word you intend to"; practice audience "certainly fewer than 10 people"; videotape yourself. The page does not cover short talks or demos. https://homes.cs.washington.edu/~mernst/advice/giving-talk.html
62. Talk advice, "Hints for Giving Technical Talks" on cs.columbia.edu (author name not shown in the fetched text): at most six to seven lines per slide; fonts at least 16 pt; number slides; "If you are running out of time, just pick one or two highlights"; "Speak slower than you think you have to"; keep a backup copy of slides; set the laptop screen blanker to a very long time and do not rely on the battery; do not squeeze last slides into question time, use the summary as the last slide during questions. Note: it says "roughly 2 minutes/slide", which conflicts with the Washington page's one per minute; teach both as a range. https://www.cs.columbia.edu/~hgs/etc/talk-hints.html

## 2. Setup facts

- GitHub account (free). Public repositories get secret scanning free. https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning
- GitHub CLI `gh` (optional; the browser works): command `gh repo create`; install not read from the install page, see Could not verify. https://cli.github.com/manual/gh_repo_create
- gitleaks install: `brew install gitleaks` (macOS), or Docker `docker pull ghcr.io/gitleaks/gitleaks:latest`. https://github.com/gitleaks/gitleaks
- pre-commit (optional): install from https://pre-commit.com/#install (link given on the gitleaks page; that page itself not opened). https://github.com/gitleaks/gitleaks
- git-filter-repo 2.47+ only if history must be rewritten. https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
- No model call is needed for this topic. A reviewer running the learner's project may need their own `ANTHROPIC_API_KEY`; the README must say so (our advice, section 7).
- Presentation tooling: none required. Any slide tool or plain Markdown.

### 2b. Setup facts added 2026-11 (deepening)

- uv (for lockfile and `.python-version` commands): commands `uv lock`, `uv sync`, `uv sync --locked`, `uv run`, `uv python pin`. Install command not read from the install page, see Could not verify. https://docs.astral.sh/uv/concepts/projects/sync/
- GitHub Codespaces or a dev-container tool is only needed if you ship a `.devcontainer/devcontainer.json`. Codespaces pricing/quota not read. https://docs.github.com/en/codespaces/setting-up-your-project-for-codespaces/adding-a-dev-container-configuration/introduction-to-dev-containers
- Anthropic Console account with an API key; set a monthly spend limit at `platform.claude.com/settings/spend-limits` before running agent evals. https://platform.claude.com/docs/en/api/rate-limits
- `gh release create TAG` needs `gh` authenticated (auth steps not read). https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository
- Current model ID is not needed for this topic's instructions; the examples in rate-limit docs list "Claude Sonnet 5.5" and "Claude Haiku 5.5" as current rows, API IDs not read here. https://platform.claude.com/docs/en/api/rate-limits

## 3. Reference code

### A. Create a repository from the current directory (private first)
```
gh repo create my-project --private --source=. --remote=upstream
```
Source: https://cli.github.com/manual/gh_repo_create. Unchanged (copied from the page's example).

### B. gitleaks pre-commit config
```yaml
repos:
  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.24.2
    hooks:
      - id: gitleaks
```
Source: https://github.com/gitleaks/gitleaks. Unchanged. The `rev` is what the page showed; the page suggests `pre-commit autoupdate` for the latest.

### C. Scan the whole git history
```
gitleaks git -v
```
Source: https://github.com/gitleaks/gitleaks. Changed: the page shows `gitleaks git -v --log-opts="--all commitA..commitB" path_to_repo`; I dropped the log-opts and path (page says no path scans the current directory).

### D. Status badge markdown (added 2026-11, deepening)
```markdown
![example workflow](https://github.com/github/docs/actions/workflows/main.yml/badge.svg)
```
Source: https://docs.github.com/en/actions/how-tos/monitor-workflows/add-a-status-badge. Unchanged (learner replaces `github/docs` and `main.yml` with their owner/repo and workflow file name).

### E. Intermediate environment variable for untrusted input (added 2026-11, deepening)
```yaml
- name: Check PR title
  env:
    TITLE: ${{ github.event.pull_request.title }}
```
Source: https://docs.github.com/en/actions/reference/security/secure-use. Unchanged, but the fetch tool returned only these lines; the page's following `run:` script was not captured.

### F. CODEOWNERS lines (added 2026-11, deepening)
```text
*       @global-owner1 @global-owner2
*.js    @js-owner
/apps/  @octocat
/apps/github @doctocat
```
Source: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners. Changed: kept 4 of the 7 example lines (dropped `*.txt`, `/build/logs/` and `docs/*` lines).

### G. Release from the CLI (added 2026-11, deepening)
```shell
gh release create v1.3.2 --title "v1.3.2 (beta)" --notes "this is a public preview release" --prerelease
```
Source: https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository. Unchanged.

### H. Minimal dev container (added 2026-11, deepening)
```jsonc
{
  // Base image the codespace is built from
  "image": "mcr.microsoft.com/devcontainers/base:ubuntu"
}
```
Source: https://docs.github.com/en/codespaces/setting-up-your-project-for-codespaces/adding-a-dev-container-configuration/introduction-to-dev-containers. Unchanged. Saved as `.devcontainer/devcontainer.json`. The fetch tool called this a minimal example; wording of the comment may be paraphrased by the tool.

## 4. Versions (as of 2026-11-25)

- gitleaks: `rev: v8.24.2` shown in the README pre-commit example at https://github.com/gitleaks/gitleaks (not necessarily the latest release; the page says to run `pre-commit autoupdate`).
- git-filter-repo: 2.47 or later for `--sensitive-data-removal`. https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
- GitHub docs pages above were current when read today. No SDK version is involved.

### Versions added 2026-11-27 (deepening)

- Anthropic spend-limit API example header shows `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/api/beta/organization/spend_limits/set
- Rate-limit page lists tier caps Start $500, Build $1,000, Scale $200,000 per month. https://platform.claude.com/docs/en/api/rate-limits
- `actions/checkout@v6` and `actions/setup-python@v5` appeared in the GitHub Python workflow example (as returned by the fetch tool, which said it adapted the sample). https://docs.github.com/en/actions/tutorials/build-and-test-code/python
- uv, `gh`: no version read.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Setting repository visibility | https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility | Steps and effects of going public | GitHub repo | 10 min | Essential |
| About READMEs | https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes | Where README goes, contents, relative links | none | 10 min | Essential |
| Removing sensitive data from a repository | https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository | Leak response: rotate first, rewrite history | git basics (13.1) | 20 min | Essential |
| gitleaks README | https://github.com/gitleaks/gitleaks | Scanning history, pre-commit hook | git | 20 min | Essential |
| Make a README | https://www.makeareadme.com/ | README section checklist | none | 10 min | Optional |
| Technical Writing One: Audience | https://developers.google.com/tech-writing/one/audience | Audience analysis, curse of knowledge | none | 20 min | Optional |
| Choose a License: no permission | https://choosealicense.com/no-permission/ | What "no license" means | none | 5 min | Optional |

Resources added 2026-11 (deepening):

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Choose a License (home, MIT, Apache-2.0, GPL-3.0 pages) | https://choosealicense.com/ | Permissions, conditions, limitations per licence | none | 15 min | Essential |
| uv: Syncing and locking; Project layout | https://docs.astral.sh/uv/concepts/projects/sync/ | `uv.lock`, `--locked`, `--frozen`, `uv run` | Python venv basics (1.1) | 15 min | Essential |
| GitHub Actions: Secure use reference | https://docs.github.com/en/actions/reference/security/secure-use | `pull_request_target`, token permissions, untrusted input | 13.2 | 20 min | Essential |
| Claude API: Rate limits and spend limits | https://platform.claude.com/docs/en/api/rate-limits | Monthly caps, setting your own limit, error codes | API key | 15 min | Essential |
| Community health files, CONTRIBUTING, CODEOWNERS, templates | https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/creating-a-default-community-health-file | Where hygiene files go | GitHub repo | 20 min | Optional |
| How to give a technical presentation (Washington) | https://homes.cs.washington.edu/~mernst/advice/giving-talk.html | Slides, structure, questions, rehearsal | none | 20 min | Essential |
| Hints for Giving Technical Talks (Columbia) | https://www.cs.columbia.edu/~hgs/etc/talk-hints.html | Slide limits, timing, backups | none | 10 min | Optional |
| Technical Writing One: Documents | https://developers.google.com/tech-writing/one/documents | Scope, audience, summary-first structure | none | 15 min | Optional |

## 6. Maturity

Established for the repository, README, licence and secret-hygiene practices (long-standing, GitHub-documented). Published agent projects are judged by reviewers on judgement, which no source here defines. "AI-detected passwords" in push protection is described by GitHub as public preview, so treat it as Emerging.

Added 2026-11 (deepening): Licences, lockfiles, Actions security, hygiene files and talk craft are Established. API-set Anthropic spend limits are early-access preview (Emerging). Agent-project mock modes and reviewer-cost caps have no documented standard (Experimental, our own practice).

## 7. Team advice, not from the docs

- Approval gate: the agent never publishes. Prepare a checklist and a diff of what will be public; the learner says "approve" explicitly before `--public`, push, or posting an article.
- Create the repo private, run the checklist, then flip visibility. Prefer a fresh repository with a clean history (copy files, new `git init`) over publishing a long-lived one whose history may hold secrets, real data or client names.
- Pre-publish checklist: gitleaks over full history; search for `.env`, internal hostnames, employer or client names, real tickets or personal data; confirm test data is synthetic; rotate any key that ever touched the repo; add `.env.example` with no values; add LICENSE; check Actions logs are safe since they become public.
- "Runnable by a reviewer" test: clone into an empty folder, follow only the README, and time it. Aim for under 10 minutes to a first passing test. Offer a mock/no-key route so a reviewer without an API key can still run tests.
- Show evidence, not claims: include the measured numbers from 14.3 (planted-defect results, cost, number of runs) and state limits honestly.
- Article alternative: same README facts, one thesis, one diagram, one result table, a "what failed" section.
- 10-minute talk shape (our suggestion): 1 min problem, 2 min design and one diagram, 3 min live or recorded demo, 2 min results and one failure, 1 min decisions and trade-offs, 1 min next steps; rehearse aloud twice, with a recorded fallback demo. Build around one idea the listener keeps.
- Do not include employer confidential material or personal details in public work.

### Added 2026-11 (deepening), our advice only

- Licence: default to MIT for a portfolio repo (simple, widely recognised); choose Apache-2.0 if you want an explicit patent grant; avoid GPL unless you want to force derivatives open. Commit a `LICENSE` file and put the name in the README. Not legal advice; check employer rules first.
- Reproducibility checklist: commit `uv.lock` and `.python-version`; README has one setup command and one test command; CI uses `uv sync --locked` so a stale lockfile fails; pin to a Python version, not "latest".
- Mock mode: ship a fake model client (recorded responses or a stub) selected by an env var such as `USE_MOCK=1`, so tests pass with no API key and no spend. Mark real-model tests with a pytest marker and skip them by default.
- Reviewer spend: print an estimated worst-case cost before any live run, add a hard cap on calls or tokens inside the code, require an explicit `--live` flag, and say in the README that the reviewer should set their own Console spend limit first.
- Public CI: trigger on `pull_request` and `push`, set `permissions: contents: read`, never put `ANTHROPIC_API_KEY` in a public workflow, run only mock-mode tests there, and never use `pull_request_target` to check out and run fork code. Add the badge only when the workflow is green.
- Hygiene files for a portfolio repo: LICENSE, README, `.env.example`, short CONTRIBUTING.md and SECURITY.md (even "open an issue; this is a demo project, no support promised"). Skip CODEOWNERS and templates for a single-author repo unless you want to show you know them. Tag one release (`v0.1.0`) so reviewers have a fixed version to run.
- Article route: same README facts, then one thesis sentence, a short scope and non-scope paragraph, a summary first, one diagram, one results table with the measured numbers, a "what failed" section, and a link to the pinned repo. Put the repo link and the exact commit or tag the article describes.
- Talk craft: 10 minutes, about 8 to 10 slides, one idea. Rehearse aloud twice with a timer. Keep a recorded demo as fallback and a backup copy of slides. Prepare three questions you expect (cost, failure, why not X) and one honest "I don't know" answer. Adjust for audience: a hiring manager wants the problem and result, an engineer wants the design and failure.
- Distribution: pin the repo, add 3 to 6 topics, link it from the CV and the article, and keep the repo description to one line stating what it does.
- Approval gate still applies to every item above: nothing is published, tagged, pinned or posted until the learner says "approve".

## 8. Could not verify

- Talk-giving guidance: the Peyton Jones paper and slide PDFs could not be read (abstract page only, PDFs unreadable or too large), so no talk advice is attributed to a source. Search snippets credit "How to give a good research talk" (Peyton Jones, Hughes, Launchbury, 1993), unopened beyond its abstract at https://www.microsoft.com/en-us/research/?p=282677.
- GitHub pages at the `/en/repositories/managing-your-repository-settings/...` paths returned 404; the working `managing-your-repositorys-settings-and-features` paths were used.
- `gh` install instructions and pre-commit.com were not opened.
- Whether the learner's 14.3 outputs exist or what they are named: no 14.3 lesson.md was present.
- Any employer or legal rules on publishing work-derived code: not researched.

Added 2026-11 (deepening):
- Peyton Jones talk slides: still unread. A search snippet only (not an opened page) credited advice such as identifying one key idea; it is not used as a fact.
- Audit bullet "Section 6 10-minute presentation ... three unsourced rules": the two talk pages above are general and do not cover short talks or demos; no source gives a 10-minute split like the one in section 7.
- The Washington page says one slide per minute; the Columbia page says roughly 2 minutes per slide. Not reconciled.
- uv install command, `gh` install and auth steps, Codespaces pricing: not opened.
- `uv sync --locked` exact error text: the uv page did not state it.
- Fork approval: which contributors need approval was not defined on the page read.
- Private vulnerability reporting setup: not covered by the SECURITY.md page; not researched.
- Whether GitHub's pinned items must be public: the pin page did not say.
- Any official page on mock modes or one-command reproducibility for agent projects: none found.
- The `run:` script lines of the GitHub intermediate-env example were not captured by the fetch tool.
- Reading note: all pages above were read through WebFetch, which returns a processed summary; quotes are as returned.
