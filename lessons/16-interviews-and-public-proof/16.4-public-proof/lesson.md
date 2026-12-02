# 16.4 Public proof and technical presentation: publish one project or write-up, and present it

**Outcome:** you have one public repository or article that a reviewer can read and run, and a 10-minute presentation of it. You approve before anything is published.

**Maturity:** the repository, README, licence and secret-hygiene practices in this lesson are **Established**. They are long-standing and documented by GitHub. One feature mentioned in passing, "AI-detected passwords" in push protection, is described by GitHub as public preview, so treat it as **Emerging**. The 10-minute talk split in this lesson is the content team's own suggestion. No source in the brief backs that exact split, so it carries no maturity label from a source.

**Maturity of the material added 2026-11 (deepening):** licences, lockfiles, GitHub Actions security, hygiene files and general talk craft are **Established**. Setting Anthropic spend limits through the API is an early-access preview, so treat it as **Emerging**. Mock modes for agent projects and reviewer-cost caps have no documented standard. They are **Experimental**: our own practice, not a published pattern.

**Cost note:** this topic makes no model call. A reviewer who runs your project may need their own `ANTHROPIC_API_KEY`, so your README must say so (content team advice). If you run live evaluations yourself while preparing, set a monthly spend limit in the Anthropic Console first (see 3.13, added 2026-11).

**Publishing note:** this topic ends with something leaving your workspace. Nothing is pushed, made public or posted until you say "approve" in plain words. An agent helping you may prepare the checklist and show you what will become public. It never publishes for you.

---

## 1. Why this matters

**In the job description**

- **R9** — "Document patterns and mentor engineers on effective agentic development practices." A public README and a 10-minute talk are documentation and teaching, done in front of strangers. If a stranger can follow your write-up, a colleague can too.
- **P7** — "Contributions to open-source projects or published work on agentic systems." This topic produces exactly one piece of published work on an agentic system: your Project 2 from 14.3, or a write-up of it.

**In real systems**

Engineers publish code for three reasons: so that others can use it, so that others can check it, and so that others can judge the author's work. Publishing has permanent effects. Once a repository is public, "the code will be visible to everyone who can visit GitHub.com" and "anyone can fork your repository". ([visibility](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility))

A **fork** is another person's own copy of your repository on GitHub. You do not control it. So anything you publish by mistake, such as an API key, cannot be fully taken back. GitHub says it directly: "You cannot remove sensitive data from other users' clones of your repository." ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository))

That is why most of this lesson is about what you do *before* the publish step.

---

## 2. Prerequisites

You need one earlier item.

- **14.3 Project 2 — Prove and document.** You must have the outputs of that milestone: the evaluation of review quality against planted defects, the security review, a README and diagrams. This lesson publishes that work. It does not create it.

14.3 itself rests on earlier topics, so you already have these skills:

- Git basics: commits, branches, pushing (13.1).
- Keeping an API key in an environment variable, out of code (1.6).

Nothing new is assumed beyond that. You need a free GitHub account. Public repositories get secret scanning for free. ([about secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning))

Note for the learner: when this lesson was written, the 14.3 lesson file did not exist yet. So this lesson cannot name your 14.3 files. Where it says "your 14.3 numbers", use whatever your 14.3 work produced.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Public proof

**Public proof** is work that a stranger can open and check without asking you anything. A claim on a CV says "I built an agent". Public proof lets the reader see the code, run the tests and read the measured results.

The stranger is called the **reviewer** in this lesson. A reviewer might be a hiring engineer, a future colleague or another learner. They have little time and they do not know your project.

### 3.2 Visibility

**Visibility** is the GitHub setting that decides who can see a repository. A **private** repository is visible only to you and people you invite. A **public** one is visible to everyone. You can switch a repository from private to public in its settings. ([visibility](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility))

GitHub lists the effects of going public. Read them slowly. ([visibility](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility))

| Effect, in GitHub's words | What it means for you |
|---|---|
| "The code will be visible to everyone who can visit GitHub.com." | Every file, not just the ones you remember. |
| "Anyone can fork your repository." | Copies you cannot delete. |
| "Actions history and logs will be visible to everyone." | Old pipeline logs from 13.2 onward become public too. |
| "Stars and watchers for this repository will be erased." | Minor for a new repository. |
| "Your changes will be published as activity." | It shows on your profile. |
| "All push rulesets will be disabled." | Any push rules you set must be reviewed again. |

Private forks are also detached into standalone private repositories. ([visibility](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility))

One important gap: that GitHub page carries no specific warning about secrets. ([visibility](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility)) The content team's conclusion is that you must review the code **and the history** yourself before publishing.

### 3.3 History

Git keeps every commit you ever made. That record is the **history**. If you committed a key in March and deleted it in April, the key is still in the March commit. Publishing the repository publishes the March commit as well.

This is why the content team advises a **fresh repository**: copy the current files into a new folder and start a new history with `git init`. That is safer than publishing a long-lived repository whose history may hold secrets, real data or client names. (Content team advice, not from the docs.)

### 3.4 Secrets, and the tools that look for them

A **secret** is any value that grants access: an API key, a password, a token. You learned in 1.6 to keep these in environment variables.

Three safeguards look for secrets. Know what each does and does not cover.

- **gitleaks** is a tool you run on your own machine. It scans a git repository for secrets. `gitleaks git -v` scans the current directory when you give no path. Exit code `0` means no leaks. Exit code `1` means leaks or an error. Exit code `126` means an unknown flag. ([gitleaks](https://github.com/gitleaks/gitleaks))
- **Push protection** is a GitHub feature that blocks hardcoded credentials before they reach a repository. The version for individual users is on by default, applies only on GitHub.com, and stops you pushing secrets to public repositories. ([about push protection](https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection))
- **Secret scanning** is a GitHub feature that "runs automatically for free" on public repositories. ([about secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning))

GitHub's list of supported patterns includes "Anthropic API Key" (secret type `anthropic_api_key`), with push protection and validity check ticked. ([supported patterns](https://docs.github.com/en/code-security/secret-scanning/introduction/supported-secret-scanning-patterns))

Notice the timing. Secret scanning on a public repository runs after the repository is public. By then the secret is already visible. So the local gitleaks scan, done before publishing, is the safeguard you control.

A **pre-commit hook** is a small check that git runs each time you commit. If the check fails, the commit is stopped. gitleaks can run as one. ([gitleaks](https://github.com/gitleaks/gitleaks))

### 3.5 Rotate

To **rotate** a credential means to cancel the old value and issue a new one. If a secret is found, the docs advise you to "rotate the affected credential immediately". ([about secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning)) Once rotated, "it can no longer be used for access", and rewriting history may be unnecessary. ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository))

Rotation comes first because it is the only step that works on copies you cannot reach.

### 3.6 README

A **README** is the file GitHub shows on the front page of a repository. GitHub displays a README found in the hidden `.github` directory, the repository root, or `docs`. If there are several, the order of precedence is `.github`, then root, then `docs`. ([about READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes))

GitHub says a README should tell the reader four things: what the project does and why it is useful, how users can get started, where users can get help, and who maintains and contributes. Longer documentation belongs in a wiki. ([about READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes))

For a reviewer, the README is the product. Most will read nothing else.

### 3.7 Licence

A **licence** is a file that tells other people what they may do with your code. Without one, "default copyright laws apply": you keep all rights, and others cannot copy, distribute or make derivative works. "You're under no obligation to choose a license." ([licensing a repository](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository))

Being viewable or forkable on GitHub "does not imply that you are permitted to use, modify, or share the software for any purpose." ([choosealicense](https://choosealicense.com/no-permission/))

So "public" and "open source" are different things. Public means visible. A licence is what grants use.

### 3.8 Audience and the curse of knowledge

The **curse of knowledge** is this: experts forget what novices do not know, so their explanations skip steps or rely on context nobody stated. ([tech writing: audience](https://developers.google.com/tech-writing/one/audience))

You have lived inside Project 2 for weeks. You are the expert, and the curse applies to you. The cure is to start from the reader. Write a short audience analysis that names the roles of your readers and how close each group is to the knowledge. Then list the tasks readers must be able to perform. ([tech writing: audience](https://developers.google.com/tech-writing/one/audience))

Good documentation supplies what the audience needs, minus what they already have. Include what readers lack. Leave out what they know. ([tech writing: audience](https://developers.google.com/tech-writing/one/audience))

### 3.9 The approval gate

An **approval gate** is a point where work stops until a person says yes. You built one for an agent in 10.6. Here the gate protects you: nothing becomes public until you have seen the checklist results and the exact list of what will be public, and have said "approve". (Content team advice, not from the docs.)

### 3.10 Choosing a licence (added 2026-11, deepening)

Section 3.7 said a licence is needed for others to use your code. Now the choice. choosealicense.com's front page gives three routes. ([choose a license](https://choosealicense.com/))

- If you work in a community, use that community's licence.
- If you want something simple and permissive, use **MIT**. It is "short and to the point" and lets people "do almost anything they want with your project, like making and distributing closed source versions".
- If you care about sharing improvements, use **GNU GPLv3**, which lets people do the same "except distributing closed source versions".

The front page does not mention Apache-2.0. Its own page does. A **permissive** licence lets people reuse your code with few conditions. A **copyleft** licence makes derived work stay under the same licence.

| | MIT | Apache-2.0 | GPL-3.0 |
|---|---|---|---|
| Kind | Permissive | Permissive | Strong copyleft |
| Permissions | Commercial use, distribution, modification, private use | Same, plus patent use | See the page: includes a patent grant |
| Conditions | Licence and copyright notice | Licence and copyright notice; state changes | Disclose source; licence and copyright notice; same licence; state changes |
| Limitations | Liability, warranty | Liability, trademark use, warranty | Liability, warranty |
| Patents | No patent grant is listed | "Contributors provide an express grant of patent rights" | Includes a patent grant |

Sources: [MIT](https://choosealicense.com/licenses/mit/), [Apache-2.0](https://choosealicense.com/licenses/apache-2.0/), [GPL-3.0](https://choosealicense.com/licenses/gpl-3.0/).

Apache-2.0 has one more rule to know. Under its section 3, patent licences granted to a user end if that user starts patent litigation alleging the Work infringes. ([Apache-2.0](https://choosealicense.com/licenses/apache-2.0/))

**Decision rule (our reading, not a recommendation from those pages).** For a portfolio repository that reviewers should freely read, run and reuse, MIT and Apache-2.0 are the two permissive options. GPL forces derived works to stay open. The pages state licence terms. They do not recommend a licence for portfolios. Our default is MIT. Choose Apache-2.0 if you want the explicit patent grant. This is not legal advice. Check your employer's rules first. ([choose a license](https://choosealicense.com/))

### 3.11 Reproducibility: lockfile, Python version file, dev container (added 2026-11, deepening)

A repository is **reproducible** when a stranger gets the same versions you had. Three files help.

**Lockfile.** A **lockfile** records the exact versions that were resolved for your dependencies. In uv, `uv.lock` is created next to `pyproject.toml`. The docs say it "should be checked into version control, allowing for consistent and reproducible installations across machines". The `.venv` directory should not be committed. uv excludes it from git automatically. ([uv project layout](https://docs.astral.sh/uv/concepts/projects/layout/))

How the commands treat the lockfile. ([uv sync](https://docs.astral.sh/uv/concepts/projects/sync/))

| Command or flag | What it does |
|---|---|
| `uv run` | Locks and syncs the project before running your command. `--no-sync` skips the sync. |
| `uv sync` | Exact by default: it removes packages that are not selected. |
| `--locked` | Checks that the lockfile matches the project metadata without changing it. If the lockfile is not up to date, "uv will raise an error instead of updating the lockfile". `uv lock --check` is equivalent. |
| `--frozen` | Uses the lockfile without checking it is current. |

A lockfile is **out of date** when project metadata changes, such as a new dependency or a changed constraint. It is not out of date because new package versions were released. ([uv sync](https://docs.astral.sh/uv/concepts/projects/sync/)) The docs page did not give the exact error text of `--locked`. So do not match on that text.

**Python version file.** `.python-version` sets a default Python version request. `uv python pin` creates it in the current directory. uv searches the working directory and its parents, not beyond project or workspace boundaries. `uv python install` with no version installs the one in the file. The file takes precedence over `requires-python`. The docs recommend a version number in the file for compatibility with other tools. ([uv Python versions](https://docs.astral.sh/uv/concepts/python-versions/))

**Dev container.** A **dev container** is a ready-made development environment described by a file. The usual location is `.devcontainer/devcontainer.json` (or `.devcontainer.json` at the root). A minimal config uses the `image` property. Codespaces falls back to a default image if there is no config. ([Codespaces dev containers](https://docs.github.com/en/codespaces/setting-up-your-project-for-codespaces/adding-a-dev-container-configuration/introduction-to-dev-containers)) Properties from the reference: ([devcontainer.json reference](https://containers.dev/implementors/json_reference/))

- `image`: "The name of an image in a container registry".
- `postCreateCommand`: runs last of three commands that finalise setup, once the container is first assigned to a user.
- `containerEnv`: container-wide environment variables. They are static. A change needs a rebuild.
- `remoteEnv`: environment variables for the tool's processes. They can change without a rebuild.
- The page documents no `secrets` property. Do not put a key in either env property of a public repository.

**Mock mode.** No official source states a pattern for this in agent projects. Our advice only: ship a fake model client (recorded responses or a stub), chosen by an environment variable such as `USE_MOCK=1`. Then tests pass with no API key and no spend. Mark real-model tests with a pytest marker and skip them by default. This is **Experimental**: our own practice.

### 3.12 Public CI, the badge, and forks (added 2026-11, deepening)

**CI** (continuous integration) runs your tests on GitHub for each push. You built this in 13.2. Going public changes its risks. Strangers can fork your repository and open pull requests.

**Badge.** A status badge is a small image showing if the workflow passes. The URL is `https://github.com/OWNER/REPOSITORY/actions/workflows/WORKFLOW-FILE/badge.svg`. `WORKFLOW-FILE` is the file name, such as `main.yml`, not the full path. `?branch=BRANCH-NAME` and `?event=push` filter it. By default it shows the default branch. If there are no runs there, it shows the latest run on any branch. Badges for private repositories cannot be accessed externally. You can also get it from the Actions tab, the workflow, the options menu, "Create status badge". ([status badge](https://docs.github.com/en/actions/how-tos/monitor-workflows/add-a-status-badge))

**Secrets and forks.** "With the exception of `GITHUB_TOKEN`, secrets are not passed to the runner when a workflow is triggered from a forked repository." ([using secrets](https://docs.github.com/en/actions/security-guides/using-secrets-in-github-actions)) For the `pull_request` event from a fork, "The `GITHUB_TOKEN` has read-only permissions in pull requests from forked repositories." ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

**The dangerous trigger.** `pull_request_target` runs in the context of the default branch of the base repository. That "prevents execution of unsafe code from the head of the pull request". It is useful for labelling or commenting on fork pull requests. Running untrusted pull request code on it "may lead to security vulnerabilities" such as cache poisoning, unintended write access or secrets. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)) The security page is blunter. "Avoid using the `pull_request_target` workflow trigger if it's not necessary." `pull_request_target` and `workflow_run` workflows "may have repository write access and access to referenced secrets" and "must not explicitly check out untrusted code, including from pull request forks." ([secure use](https://docs.github.com/en/actions/reference/security/secure-use))

**Two more rules from the same page.** ([secure use](https://docs.github.com/en/actions/reference/security/secure-use))

1. Set the default `GITHUB_TOKEN` permission to read-only for repository contents and raise it per job.
2. For untrusted input such as `github.event.pull_request.title`, pass it through an intermediate environment variable (`env:`) instead of writing it inline in a `run` script. The page calls this "the preferred approach". The idea: the value then arrives as data in a variable, not as text pasted into a shell script.

**Approval for fork runs.** Workflow runs from fork pull requests "may require manual approval from a maintainer with write access". It is configurable at repository, organisation or enterprise level. The page did not define exactly which contributors need approval. ([approving runs](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-workflow-runs/approving-workflow-runs-from-public-forks))

### 3.13 Protecting spend (added 2026-11, deepening)

A reviewer who runs your agent spends money on their own key. You also spend on yours while preparing. Know the Anthropic limits. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))

- Limits are of two kinds: **spend limits** (maximum monthly cost) and **rate limits**.
- Each tier has a monthly cap: Start $500, Build $1,000, Scale $200,000 USD.
- You can set your own organisation limit below the tier cap in the Console, at Spend limits (`platform.claude.com/settings/spend-limits`). Use "Adjust limit" or "Set limit" next to "Monthly spend limit". It cannot exceed the tier cap. Workspaces can have their own limits. If unset, they match the organisation's.

The two limit kinds fail differently. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))

| You hit | HTTP status | Error type | Notes |
|---|---|---|---|
| A limit you set | 400 | `invalid_request_error` | Message starts `You have reached your specified API usage limits` (workspace: `You have reached your specified workspace API usage limits`). |
| The tier cap | 429 | `rate_limit_error` | `error.details.error_code` is `enforced_spend_limit_reached`. No `retry-after` header, so SDK automatic retries fail until access resumes at 00:00 UTC on the first of next month. |

Setting organisation and workspace limits through the API (`POST /v1/organizations/spend_limits`, body `amount`, `scope`, `period` of `daily`, `monthly` or `weekly`) is "in an early access preview". Request access through the Anthropic account team. `amount` is in minor units: "50000" is $500.00. ([spend limits API](https://platform.claude.com/docs/en/api/beta/organization/spend_limits/set)) That is **Emerging**. The Console route is the one to use.

Nothing in the Anthropic docs read protects a third party's key. A reviewer's own key and own spend limit are their controls. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits)) A cost cap inside your project (a call or token budget, a dry-run estimate) is our advice only. See Part 5 in section 5.

### 3.14 Hygiene files, templates and releases (added 2026-11, deepening)

**Community health files** are standard files GitHub recognises. Supported files and places: `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `SUPPORT.md` and `ACCESSIBILITY.md` in the root, `.github` or `docs`. `FUNDING.yml` goes in `.github`. Issue and pull request templates plus `config.yml` go in `.github/ISSUE_TEMPLATE`. ([community health files](https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/creating-a-default-community-health-file))

- **CONTRIBUTING:** the file name is not case sensitive. GitHub links to it when someone opens an issue or pull request. Look-up order is `.github`, root, `docs`. Suggested contents: steps for good issues and pull requests, links to docs or a code of conduct, and behaviour expectations. ([contributing guidelines](https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/setting-guidelines-for-repository-contributors))
- **SECURITY.md:** create it from the Security tab, "Security policy", "Start setup". Add "information about supported versions of your project and how to report a vulnerability". The page does not cover private vulnerability reporting, so this lesson does not teach it. ([security policy](https://docs.github.com/en/code-security/getting-started/adding-a-security-policy-to-your-repository))
- **CODEOWNERS:** a file in `.github/`, root or `docs/`, with the first found in that order used, per branch. Code owners are automatically requested for review on pull requests touching their files. Later matching lines win. Owners need explicit write access. Draft pull requests do not trigger requests. The file must be under 3 MB. ([code owners](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners))
- **Templates:** issue templates live on the default branch in `.github/ISSUE_TEMPLATE`. `.md` templates need `name:` and `about:` front matter. `.yml` issue forms need `name:` and `description:`. A pull request template can be in the root, `docs` or `.github` on the default branch. ([templates](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/about-issue-and-pull-request-templates))
- **Releases:** go to the Releases page, "Draft a new release", choose or create a tag, "Generate release notes", and optionally tick "This is a pre-release". The CLI is `gh release create TAG`. Without "Set as latest release", the latest label follows semantic versioning. ([releases](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository))

### 3.15 Distribution and your profile (added 2026-11, deepening)

Three GitHub features make the work findable.

- **Pins:** you can pin up to six repositories and gists combined through "Customize your pins" on your profile. ([pinning](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/pinning-items-to-your-profile)) The page did not say whether pinned items must be public.
- **Topics:** labels on a repository. Use lowercase letters, numbers and hyphens only, 50 characters or fewer each, at most 20 per repository. Add them with the gear icon next to "About". Topic names are public even on private repositories. ([topics](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics))
- **Profile README:** a public repository named exactly your username with a non-empty `README.md` in its root. It stops showing if you rename the account, make the repository private, or empty it. ([profile README](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme))

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A[Project 2 working copy from 14.3] --> B[Audience analysis: who reads, what must they do]
    B --> C[Fresh folder, new git init, copy only what should be public]
    C --> D[README, LICENSE, .env.example, .gitignore]
    D --> E[Pre-publish checklist: gitleaks, manual search, synthetic data check]
    E -->|leak or doubt| F[Remove it. Rotate any key that touched the repo]
    F --> E
    E -->|clean| G[Create PRIVATE GitHub repository and push]
    G --> H[Reviewer test: clone to empty folder, follow README only, time it]
    H -->|stuck or too slow| D
    H -->|works| I{Learner says approve?}
    I -->|no| J[Stop. Nothing is published]
    I -->|yes| K[Change visibility to public]
    K --> L[Rehearse and give the 10-minute presentation]
```

The single most important shape in this diagram is the diamond. Every arrow into "public" passes through your approval.

### Step by step

1. **Decide the reader.** Write three or four lines: who will read this, how much they know, and what they must be able to do afterwards. ([tech writing: audience](https://developers.google.com/tech-writing/one/audience))
2. **Start clean.** Copy the files you want public into a new folder and begin a new history. This leaves old commits behind. (Content team advice.)
3. **Write the reader-facing files.** A README with GitHub's four items. ([about READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes)) A licence file, usually `LICENSE.txt`, `LICENSE.md` or `LICENSE.rst`, at the repository root. ([licensing a repository](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)) A `.env.example` that lists the variable names with no values (content team advice).
4. **Run the pre-publish checklist.** It is in section 6. The core of it is a gitleaks scan plus a manual search for things no scanner knows are private, such as an employer's name.
5. **Fix and repeat.** If anything is found, remove it and rotate any key involved, then run the checklist again. ([about secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning))
6. **Create the repository as private and push.** The GitHub CLI command is `gh repo create [<name>] [flags]`. Run without prompts, it needs a name plus one of `--public`, `--private` or `--internal`. ([gh repo create](https://cli.github.com/manual/gh_repo_create)) Private first is the content team's suggested safe pattern.
7. **Run the reviewer test.** Clone the private repository into an empty folder. Follow only the README. Time yourself. Aim for under 10 minutes to a first passing test. (Content team advice.)
8. **Stop at the gate.** Look at the checklist results and the file list. Say "approve", or do not.
9. **Change visibility.** Open the repository, go to Settings, and in the "Danger Zone" click "Change visibility". Select the public option, confirm the repository, acknowledge the listed effects, and click "Make this repository public". ([visibility](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility))
10. **Present.** Give the 10-minute talk from section 6.

### Where the added material fits (added 2026-11, deepening)

The ten steps stay the same. The material from 3.10 to 3.15 slots into them.

| Step | Added work |
|---|---|
| 3 Write the reader-facing files | Choose and commit the licence (3.10). Commit `uv.lock` and `.python-version` (3.11). Add a mock mode so tests need no key (3.11). Add short `CONTRIBUTING.md` and `SECURITY.md` (3.14). |
| 4 Run the checklist | Also confirm no `ANTHROPIC_API_KEY` is in any workflow file, and set your own Console spend limit (3.12, 3.13). |
| 7 Reviewer test | Run it with `uv sync --locked` and the mock route. Check the CI badge is green (3.11, 3.12). |
| 9 Change visibility | After approval only: tag a release, add topics, pin the repository (3.14, 3.15). |
| 10 Present | Use the talk craft rules in section 6. |

### What happens when a stranger opens a pull request on your public repository (added 2026-11, deepening)

```mermaid
flowchart TD
    A[Stranger forks and opens a pull request] --> B{Fork run needs maintainer approval?}
    B -->|yes| C[Run waits for a maintainer with write access]
    B -->|no or approved| D[Workflow on pull_request event starts]
    C --> D
    D --> E[GITHUB_TOKEN is read-only. Other secrets are not passed]
    E --> F[Mock-mode tests run. No API key, no spend]
    F --> G[Badge reflects the result]
    A -.->|pull_request_target, avoid| H[Runs in base repository context, may have write access and secrets]
```

1. A stranger forks the repository and opens a pull request. The fork is theirs. You do not control it. ([visibility](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility))
2. The run may wait for approval from a maintainer with write access. This is configurable. ([approving runs](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-workflow-runs/approving-workflow-runs-from-public-forks))
3. The `pull_request` workflow starts. The token is read-only and other secrets are not passed. ([using secrets](https://docs.github.com/en/actions/security-guides/using-secrets-in-github-actions), [events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))
4. Because no key is available, only mock-mode tests can run. That is why mock mode and public CI go together (our design).
5. The dotted path is the trap. A `pull_request_target` workflow that checks out and runs the fork's code gives untrusted code a base-repository context. ([secure use](https://docs.github.com/en/actions/reference/security/secure-use))

---

## 5. Small working example

The example has three parts: the commands that take a clean folder to a private repository, a pre-commit hook, and a README skeleton.

### Part 1 — scan, then create a private repository (learning prototype)

Run these from inside the fresh project folder, after your files are committed.

```bash
# 1. Scan the repository for secrets. Exit code 0 means no leaks.
gitleaks git -v
echo "gitleaks exit code: $?"

# 2. Optional: keep a report to show at the approval gate.
#    Save it OUTSIDE the project folder so it is never committed.
gitleaks git --report-path ../gitleaks-report.json

# 3. Create the GitHub repository as PRIVATE, from this folder, and push.
gh repo create my-project --private --source=. --remote=upstream --push

# 4. STOP. Do not change visibility here.
#    Visibility is changed in the browser, only after you say "approve".
```

Not run by the content team — you will run and verify it in the lab.

Based on the brief's reference code. What we changed: the gitleaks page shows `gitleaks git -v --log-opts="--all commitA..commitB" path_to_repo`, and the brief dropped the `--log-opts` and the path. ([gitleaks](https://github.com/gitleaks/gitleaks)) The `gh` line is the docs example `gh repo create my-project --private --source=. --remote=upstream`, with the documented `--push` flag added by us. ([gh repo create](https://cli.github.com/manual/gh_repo_create)) The `../` in the report path and the `echo` line are also ours.

**What each important part does**

- `gitleaks git -v` scans the repository in the current directory, because no path is given. `-v` prints the findings. ([gitleaks](https://github.com/gitleaks/gitleaks))
- `echo "... $?"` prints the exit code of the command before it. `0` is no leaks. `1` is leaks **or an error**, so read the output and do not assume which. ([gitleaks](https://github.com/gitleaks/gitleaks))
- Use `gitleaks git`, not `gitleaks detect`. The `detect` command was deprecated in v8.19.0. ([gitleaks](https://github.com/gitleaks/gitleaks))
- `--report-path` saves the findings to a file. ([gitleaks](https://github.com/gitleaks/gitleaks)) A report can quote the secrets it found, so we write it outside the folder (our precaution).
- `--private` creates the repository hidden. `--source=.` uses the current folder as the source. `--remote=upstream` names the remote. `--push` pushes your local commits to the new repository. ([gh repo create](https://cli.github.com/manual/gh_repo_create))
- `my-project` is the name. With `--source`, the name defaults to the source folder's name if you leave it out. ([gh repo create](https://cli.github.com/manual/gh_repo_create))
- There is no `--public` anywhere. That is deliberate. The step that publishes is separate and done by hand.

**Known limit of this prototype:** the brief's shortened command drops the `--log-opts="--all ..."` part of the page's example. This lesson cannot confirm from the brief whether the short form covers every branch. Check that in the lab. A fresh repository with one branch and a new history makes the question much smaller.

### Part 2 — a gitleaks pre-commit hook (production-ready configuration, copied unchanged)

Put this in a file named `.pre-commit-config.yaml` at the repository root, then run `pre-commit install`. ([gitleaks](https://github.com/gitleaks/gitleaks))

```yaml
repos:
  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.24.2
    hooks:
      - id: gitleaks
```

Not run by the content team — you will run and verify it in the lab.

Source: [gitleaks](https://github.com/gitleaks/gitleaks). Unchanged from the page.

**What each important part does**

- `repo` says where the hook comes from.
- `rev: v8.24.2` pins the version. It is the version the page showed on 2026-11-25, not necessarily the latest. The page suggests `pre-commit autoupdate` to move to the latest. ([gitleaks](https://github.com/gitleaks/gitleaks))
- `id: gitleaks` names the hook to run on each commit.
- To skip it once, use `SKIP=gitleaks git commit -m "..."`. ([gitleaks](https://github.com/gitleaks/gitleaks)) Treat a skip like a bypass: have a reason you could say aloud.

### Part 3 — a README skeleton (learning prototype)

```markdown
# Project name

One sentence: what it does and why it is useful.

## What it does
Three or four lines. One diagram: ![architecture](./docs/architecture.png)

## Get started
Needs: Python version, your own ANTHROPIC_API_KEY (or use the no-key route below).
1. Clone the repository.
2. Copy `.env.example` to `.env` and fill in the values.
3. Install: `<your install command>`
4. Run the tests without a key: `<your mock test command>`
   Expected output: `<paste the real passing output here>`

## Results
Measured, from the evaluation: planted defects found, cost, number of runs.
See [the full results](./docs/results.md).

## Limits and what failed
What it does not do. One thing that went wrong and what you changed.

## Help and maintainer
Where to ask questions. Who maintains this.

## Licence
See [LICENSE.txt](./LICENSE.txt), or state that no licence is offered.
```

Not run by the content team — you will run and verify it in the lab.

Built from GitHub's four README items and the makeareadme.com section list. ([about READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes), [makeareadme](https://www.makeareadme.com/)) The Results and "what failed" sections and the no-key route are content team advice.

**What each important part does**

- The first line and "What it does" answer GitHub's first item: what the project does and why it is useful. ([about READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes))
- "Get started" lists specific numbered steps. "Listing specific steps helps remove ambiguity." Usage examples should show the expected output. ([makeareadme](https://www.makeareadme.com/))
- The required environment variable is named. Documenting required environment variables is part of the makeareadme advice. ([makeareadme](https://www.makeareadme.com/))
- The links are **relative links**: they start with `./`, not `https://`. Relative links resolve from the current file. A link starting with `/` resolves from the repository root. Relative links are preferred because absolute links may not work in clones. ([about READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes))
- Each link's text sits on a single line. GitHub requires that. ([about READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes))
- "Help and maintainer" covers GitHub's third and fourth items.
- The Licence section either points to the file or says no licence is offered. Authors can say in the README that no licence is offered. ([choosealicense](https://choosealicense.com/no-permission/))
- The `<...>` placeholders are yours to fill from your own project. Do not publish a README with a placeholder left in.

### Part 4 — reproducibility commands (added 2026-11, deepening; learning prototype)

Run in the fresh project folder. Assumes uv is installed (the install command was not read for this lesson).

```bash
uv python pin 3.12          # writes .python-version in this folder
uv lock                     # writes or updates uv.lock
uv sync --locked            # fails if uv.lock is out of date; never edits it
uv run pytest -m "not live" # runs mock-mode tests only
git add .python-version uv.lock pyproject.toml   # by name, not "git add ."
```

Not run by the content team — you will run and verify it in the lab.

Commands and flags are from the uv docs. ([uv sync](https://docs.astral.sh/uv/concepts/projects/sync/), [uv Python versions](https://docs.astral.sh/uv/concepts/python-versions/)) The `-m "not live"` marker, and the choice of `3.12`, are ours. Use a version number in `.python-version`, as the docs recommend.

- `uv python pin` creates `.python-version`. `uv lock` produces the lockfile.
- `--locked` is the check you want in CI and in the reviewer test. A stale lockfile becomes an error, not a silent change.
- Do not add `.venv`. uv excludes it from git automatically. ([uv layout](https://docs.astral.sh/uv/concepts/projects/layout/))

### Part 5 — mock client and call cap (added 2026-11, deepening; learning prototype)

Our own design. No official source gives a pattern for this. It needs `pytest` installed and makes no model call.

```python
import os
import pytest

MAX_LIVE_CALLS = 5

class MockClient:
    """Fixed answer. No key, no spend."""
    def review(self, diff: str) -> str:
        return "MOCK: 1 finding"

class CappedClient:
    """Wraps a real client and refuses call number max_calls + 1."""
    def __init__(self, real, max_calls=MAX_LIVE_CALLS):
        self.real, self.max_calls, self.calls = real, max_calls, 0
    def review(self, diff: str) -> str:
        if self.calls >= self.max_calls:
            raise RuntimeError(f"call cap {self.max_calls} reached")
        self.calls += 1
        return self.real.review(diff)

def get_client(live: bool, real=None):
    if not live or os.environ.get("USE_MOCK") == "1":
        return MockClient()
    if real is None:
        raise ValueError("live mode needs a real client")
    return CappedClient(real)

def test_default_is_mock():
    assert get_client(live=False).review("x").startswith("MOCK")

def test_cap_stops_extra_calls():
    c = CappedClient(MockClient(), max_calls=2)
    c.review("x"); c.review("x")
    with pytest.raises(RuntimeError):
        c.review("x")
```

Not run by the content team — you will run and verify it in the lab.

- `get_client(live=False)` is the default, so a reviewer who types nothing special spends nothing. Live mode is opt-in (a `--live` flag in your real CLI).
- `USE_MOCK=1` forces mock mode even if `live` is true. CI sets it.
- `CappedClient` is a hard cap in code. It is a different control from a Console spend limit. Keep both.
- Before any live run, also print a worst-case cost estimate and tell the reviewer to set their own Console spend limit first (our advice).

### Part 6 — public CI workflow (added 2026-11, deepening; learning prototype)

Save as `.github/workflows/ci.yml`.

```yaml
name: ci
on:
  push:
  pull_request:
permissions:
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    env:
      USE_MOCK: "1"
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      # Add your uv install step here (install command not read for this lesson).
      - run: uv sync --locked
      - run: uv run pytest -m "not live"
```

Not run by the content team — you will run and verify it in the lab.

The action versions `actions/checkout@v6` and `actions/setup-python@v5` come from GitHub's Python workflow example as returned by the fetch tool, which said it adapted the sample. Check them against the live page. ([Python workflow](https://docs.github.com/en/actions/tutorials/build-and-test-code/python)) The rest is our design from the advice in 3.12.

- Triggers are `push` and `pull_request`. There is no `pull_request_target`.
- `permissions: contents: read` keeps the token read-only. ([secure use](https://docs.github.com/en/actions/reference/security/secure-use))
- There is no `ANTHROPIC_API_KEY` anywhere. Forks would not receive it anyway, and the logs are public.
- `uv sync --locked` makes a stale lockfile fail the build.
- The badge for this file is `https://github.com/OWNER/REPOSITORY/actions/workflows/ci.yml/badge.svg`. Add it to the README only when the run is green. ([status badge](https://docs.github.com/en/actions/how-tos/monitor-workflows/add-a-status-badge))
- For any workflow that must read untrusted input, such as a pull request title, use the pattern below. The brief captured only the `env` lines. The `run:` script that follows was not captured, so write your own that reads `$TITLE`.

```yaml
- name: Check PR title
  env:
    TITLE: ${{ github.event.pull_request.title }}
```

Not run by the content team — you will run and verify it in the lab.

### Part 7 — release and CODEOWNERS (added 2026-11, deepening; learning prototype)

Only after you say "approve" and the repository is public:

```bash
gh release create v0.1.0 --title "v0.1.0" --notes "First public version" --prerelease
```

Not run by the content team — you will run and verify it in the lab.

This is the docs example (`gh release create v1.3.2 --title "v1.3.2 (beta)" --notes "this is a public preview release" --prerelease`) with our tag and text. ([releases](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)) Drop `--prerelease` if you want the release to count as a normal release. A tag gives reviewers a fixed version to run (our advice). Your README should say which tag the write-up describes.

For reading, here are CODEOWNERS lines from the docs. Later lines win over earlier ones. ([code owners](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners))

```text
*       @global-owner1 @global-owner2
*.js    @js-owner
/apps/  @octocat
/apps/github @doctocat
```

Not run by the content team — you will run and verify it in the lab.

Here `*.js` files go to `@js-owner`, overriding the `*` line. Files under `/apps/` go to `@octocat`, and `/apps/github` overrides that with `@doctocat`. A single-author portfolio repository does not need CODEOWNERS. The sample is here so you can read one.

---

## 6. Real-world use

### The pre-publish checklist

This is content team advice, built on the docs where a source is shown. Run every line. Write the result next to each.

1. gitleaks over the repository, exit code `0`. ([gitleaks](https://github.com/gitleaks/gitleaks))
2. No `.env` file is tracked. Sensitive files are in `.gitignore`. ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository))
3. Manual search for things a scanner cannot know: internal hostnames, employer or client names, real ticket numbers, personal data.
4. All test data is synthetic, meaning invented, not copied from a real system.
5. Any key that ever touched the old repository has been rotated.
6. `.env.example` exists and holds names only, no values.
7. A LICENSE file exists, or the README says no licence is offered. ([licensing a repository](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository), [choosealicense](https://choosealicense.com/no-permission/))
8. Pipeline logs are safe to show, because "Actions history and logs will be visible to everyone." ([visibility](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility))
9. No employer confidential material and no personal details anywhere.

Habits from GitHub's own prevention list that keep the checklist short: do not hardcode secrets, use a pre-commit hook such as gitleaks or git-secrets, avoid `git add .` and `git commit -a`, and enable push protection. ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository))

### When push protection blocks you

If GitHub blocks a push, review the flagged code, remove the sensitive content, and push again. GitHub offers three bypass reasons: "It's used in tests", "It's a false positive", "I'll fix it later". Each bypass creates an alert and an audit log entry. ([about push protection](https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection))

"I'll fix it later" on a public repository means the secret is public now. Do not choose it.

### If a secret gets out anyway

Follow this order. ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository))

1. **Revoke or rotate the credential first.** Once rotated it can no longer be used for access, and rewriting history may be unnecessary.
2. Only if the data must still be removed: install `git-filter-repo` 2.47 or later. Run `git-filter-repo --sensitive-data-removal --invert-paths --path PATH-TO-YOUR-FILE-WITH-SENSITIVE-DATA`. Then `git push --force --mirror origin`. Then contact GitHub Support.
3. Remember the limits. You cannot remove the data from other people's clones. An old clone pushed back can restore the data.

### The reviewer test

A repository is "runnable by a reviewer" when a stranger can get a passing test from the README alone. Test it the way the reviewer will meet it. (Content team advice.)

- Clone into an empty folder. Use only the README. Do not use your memory.
- Time it. Aim for under 10 minutes to a first passing test.
- Offer a mock, no-key route, so a reviewer without an API key can still run the tests.
- Each place you got stuck is the curse of knowledge showing itself. Fix the README, not your memory. ([tech writing: audience](https://developers.google.com/tech-writing/one/audience))

### Evidence, not claims

Put the measured numbers from 14.3 in the README: planted-defect results, cost, number of runs. State the limits honestly. (Content team advice.) Reviewers of agent projects judge your judgement, and no source in the brief defines how. Honest numbers and a named failure are the content team's best advice for showing it.

### The article alternative

If you publish a write-up instead of a repository, keep the same facts as the README and shape them as: one thesis, one diagram, one result table, and a "what failed" section. (Content team advice.) The same approval gate applies before posting. The same audience rules apply: explain more than you think necessary, prefer simple words, avoid idioms. ([tech writing: audience](https://developers.google.com/tech-writing/one/audience))

### The 10-minute presentation

This exact 10-minute split is the content team's suggestion. No source gives a 10-minute split. General talk craft, from two university pages, is in the "Talk craft" part below (added 2026-11).

| Minutes | Part | What you show |
|---|---|---|
| 1 | Problem | Who has this problem and why it costs them. |
| 2 | Design | One diagram. Why each agent or step exists. |
| 3 | Demo | Live, or recorded. |
| 2 | Results and one failure | The measured numbers. One thing that went wrong. |
| 1 | Decisions and trade-offs | One choice you made and what you gave up. |
| 1 | Next steps | What you would do with another month. |

Three rules go with it (content team advice):

- Build the talk around **one idea** the listener keeps. Write that idea as one sentence before you make a slide.
- Rehearse aloud twice, with a timer.
- Keep a recorded fallback demo. Live demos fail.

No slide tool is required. Any slide tool or plain Markdown will do. For the README, a screenshot or a short GIF helps; makeareadme.com names ttygif and Asciinema for this. ([makeareadme](https://www.makeareadme.com/))

### Talk craft: slides, pace, questions, rehearsal (added 2026-11, deepening)

Two pages give general talk advice. Neither covers short talks or demos, so the 10-minute split above stays our own.

From "How to give a technical presentation" (Washington; author name not shown in the fetched text). ([Washington](https://homes.cs.washington.edu/~mernst/advice/giving-talk.html))

- "About one slide per minute is a good pace."
- "Start your talk with motivation and examples." "Never start your talk with an outline slide."
- "Do not end the talk with future work." "Do not try to fit too much material in a talk." Keep fonts large enough for the back of the room.
- Questions: "it is a good idea to repeat the question". "Be willing to answer a question with 'no' or 'I don't know'". "You will get into more trouble if you blather on or you make up an answer on the fly."
- Rehearsal: "Always give at least one practice talk". Rehearse aloud, saying "every word you intend to". The practice audience is "certainly fewer than 10 people". Videotape yourself.

From "Hints for Giving Technical Talks" (Columbia; author name not shown in the fetched text). ([Columbia](https://www.cs.columbia.edu/~hgs/etc/talk-hints.html))

- At most six to seven lines per slide. Fonts at least 16 pt. Number the slides.
- "If you are running out of time, just pick one or two highlights." "Speak slower than you think you have to."
- Keep a backup copy of the slides. Set the laptop screen blanker to a very long time and do not rely on the battery.
- Do not squeeze the last slides into question time. Use the summary as the last slide during questions.

**The two pages disagree on pace.** Washington says about one slide per minute. Columbia says "roughly 2 minutes/slide". The brief did not reconcile them, so treat them as a range: one to two minutes per slide. For 10 minutes that is roughly 5 to 10 slides. Our earlier advice of 8 to 10 slides sits at the fast end. A 3-minute demo is one long "slide". Time yourself in rehearsal and let that decide.

**One conflict with our own table.** Washington says do not end with future work. Our table has a 1-minute "Next steps" part. Resolve it this way: keep it to one sentence and end on your summary slide, not on a roadmap. That choice is ours.

**Our advice on top of the sources** (no source gives these):

- **Demo risk:** keep a recorded demo as fallback, plus a backup copy of the slides. The Columbia advice on backups and screen blankers is the same idea.
- **Audiences:** a hiring manager wants the problem and the result. An engineer wants the design and the failure. Decide which listener you have before you build the slides.
- **Questions to expect:** cost, failure, and "why not X". Write each answer in two sentences. Prepare one honest "I don't know" answer, as the Washington page allows.
- **Rehearsal:** twice aloud with a timer, as before, and record at least one run.

### Reproducibility checklist for the reviewer test (added 2026-11, deepening)

Extend the reviewer test with these checks. They are our advice, built on the uv and Actions facts in section 3.

1. `uv.lock` and `.python-version` are committed. `.venv` is not.
2. The README has one setup command and one test command.
3. CI runs `uv sync --locked`, so a stale lockfile fails.
4. `.python-version` holds a version number, not "latest".
5. Mock mode passes with no key. Real-model tests are marked `live` and skipped by default.
6. The README names the tag or commit the reviewer should check out.

If you ship a `.devcontainer/devcontainer.json`, keep it minimal (`image`, maybe `postCreateCommand`). Do not put keys in `containerEnv` or `remoteEnv`. A Dockerfile route is also possible, but no source in the brief covers it.

### Protecting reviewer spend (added 2026-11, deepening)

Our advice, using the facts in 3.13:

- Require an explicit `--live` flag before any real call.
- Print an estimated worst-case cost first.
- Keep a hard call or token cap in the code (Part 5).
- Tell the reviewer in the README to set their own Console spend limit before running evals. A limit they set returns HTTP 400 when hit. The tier cap returns HTTP 429 with no `retry-after`, so retries will not help. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- Never put a key in a public workflow.

### Hygiene files for a portfolio repository (added 2026-11, deepening)

Our advice. Include: `LICENSE`, `README`, `.env.example`, a short `CONTRIBUTING.md` and a short `SECURITY.md`. Even "open an issue; this is a demo project, no support promised" is a valid SECURITY.md line. Skip CODEOWNERS and templates for a single-author repository, unless you want to show you know them. Tag one release (`v0.1.0`) so reviewers have a fixed version to run. Do all of it in the private repository before the gate, except the release and pin, which wait for "approve".

### The article route in detail (added 2026-11, deepening)

If you publish an article, use the same facts as the README. Google's technical writing course adds structure. A good document starts by defining scope (and non-scope), names the audience, summarises the key points at the start (assume readers may stop after the first paragraph), relates new ideas to familiar ones, and is organised around what readers need to do. ([tech writing: documents](https://developers.google.com/tech-writing/one/documents))

A layout that fits (our advice, built on that):

1. One thesis sentence.
2. A short scope and non-scope paragraph.
3. A summary of the result, first.
4. One diagram.
5. One results table with the measured numbers from 14.3.
6. A "what failed" section.
7. A link to the pinned repository, with the exact tag or commit the article describes.

The approval gate applies before posting. No source in the brief covers any specific publishing platform.

### Distribution (added 2026-11, deepening)

Our advice, using 3.15. Pin the repository. Add 3 to 6 topics. Link it from your CV and from the article. Keep the repository description to one line stating what it does. Do these only after you say "approve".

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Scanners find patterns, not meaning.** gitleaks and GitHub's scanning look for known secret formats. ([supported patterns](https://docs.github.com/en/code-security/secret-scanning/introduction/supported-secret-scanning-patterns)) They do not know that a client's name is confidential. The manual search in the checklist is not optional. (The second sentence is the content team's conclusion.)
- **Push protection is not a full safety net.** The user version applies only on GitHub.com and to pushes to public repositories. Repository-level push protection is off by default and needs GitHub Secret Protection. ([about push protection](https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection)) In the private-first pattern, do not count on it catching anything during the private push.
- **Publishing cannot be undone.** Forks and clones are outside your control. ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository))
- **A README has a size limit.** Content beyond 500 KiB is truncated on GitHub. Longer documentation belongs in a wiki. ([about READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes))
- **The licence picker has a limit.** "The license picker is only available when you create a new project on GitHub." Otherwise you add the file by hand in the browser. ([licensing a repository](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)) With the CLI, `--license` on `gh repo create` sets one at creation, and `gh repo license list` shows the keywords. ([gh repo create](https://cli.github.com/manual/gh_repo_create))

**Alternatives and trade-offs**

| Choice | Option A | Option B | Trade-off |
|---|---|---|---|
| What to publish | A repository | An article | A repository can be run, which is stronger proof. An article is quicker to read and exposes no code. |
| Which history | Fresh repository, new `git init` | Existing repository made public | Fresh loses your commit story but leaves old mistakes behind. Existing keeps the story and every old commit with it. (Content team advice favours fresh.) |
| Creation | Private first, then change visibility | `--public` at creation | Private first gives you a place to run the reviewer test before anyone can see it. `--public` is one step shorter and has no gate. ([gh repo create](https://cli.github.com/manual/gh_repo_create)) |
| Licence | Add a licence | No licence | With one, others may use the code on its terms. Without one, you keep all rights and others cannot copy or build on it. ([licensing a repository](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)) |
| Tooling | `gh` CLI | Browser only | The CLI is repeatable. The browser needs no install. Both work. |

**Licence choice (added 2026-11, deepening).** The pages state terms. They do not recommend a licence for portfolios. ([choose a license](https://choosealicense.com/))

| Licence | Pick it when | What you give up |
|---|---|---|
| MIT | You want the simplest permissive option. People may even distribute closed-source versions. | No patent grant is listed. |
| Apache-2.0 | You want an explicit patent grant from contributors. | More conditions: state changes. Patent licences end for a user who sues over the Work. |
| GPL-3.0 | You want derived works to stay open. | Others who want to keep their changes closed will avoid it. |
| None | You do not want others to reuse the code. | Reviewers may be unsure they may even run it. Others cannot copy or build on it. |

Our default for a portfolio is MIT. This is not legal advice.

**More limits (added 2026-11, deepening)**

- **No official pattern for agent projects.** Mock modes, one-command runs and reviewer cost caps have no documented standard. They are our practice (Experimental). A Dockerfile route is not covered by any source read.
- **A lockfile pins your dependencies, not the model.** A lockfile records exact package versions. It does not make a live model's answers repeatable. Mock mode is how a reviewer gets a deterministic run.
- **The `--locked` error text is not documented** on the page read. Do not write tests that match it.
- **Fork approval rules are partly unknown.** The page did not say exactly which contributors need approval.
- **API-set spend limits are early access.** Use the Console route. Nothing read protects a third party's key.
- **Pinned items:** the page did not say whether they must be public.
- **Private vulnerability reporting** is not covered by the SECURITY.md page, so the lesson does not teach it.
- **Talk sources disagree** on slide pace (one per minute against two minutes per slide) and cover neither short talks nor demos.
- **Do not skip hygiene files for the wrong reason.** They help, but a clean README and a green mock-mode test matter more to a reviewer with ten minutes.

**When not to publish**

- When the work contains, or was derived from, employer confidential material or personal data. (Content team advice.)
- When you are not sure whether an employer's rules allow it. The brief did not research employer or legal rules on publishing work-derived code. Ask before you publish, not after.
- When any checklist line is unresolved. A late publish costs a day. A leaked key or a client name costs much more.
- When you have not approved. If you have a doubt, the answer at the gate is "no".

In those cases the article route, written with synthetic examples only, may still be open to you.

---

## 8. Common mistakes

**1. Deleting a secret from the file and thinking it is gone**

- *How to spot it:* gitleaks still reports a finding in an old commit after you removed the line.
- *How to fix it:* rotate the credential first. Then publish from a fresh repository with a new history, or rewrite history with `git-filter-repo`. ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository))

**2. Rewriting history before rotating**

- *How to spot it:* you are running `git-filter-repo` while the leaked key still works.
- *How to fix it:* rotate first. Rewriting cannot reach other people's clones. ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository))

**3. Creating the repository with `--public` straight away**

- *How to spot it:* `--public` appears in your first `gh repo create` command, or the repository was public before the reviewer test.
- *How to fix it:* create with `--private`, run the checklist and reviewer test, then change visibility after approval. ([gh repo create](https://cli.github.com/manual/gh_repo_create); the pattern is content team advice)

**4. Reading exit code `1` from gitleaks as "one leak"**

- *How to spot it:* you assumed the meaning without reading the output.
- *How to fix it:* `1` means leaks or an error. Read the output. Only `0` means clean. ([gitleaks](https://github.com/gitleaks/gitleaks))

**5. Using `gitleaks detect`**

- *How to spot it:* a deprecation message, or an old tutorial's command in your notes.
- *How to fix it:* use `gitleaks git`. `detect` was deprecated in v8.19.0. ([gitleaks](https://github.com/gitleaks/gitleaks))

**6. Trusting the scanner for everything**

- *How to spot it:* your checklist has a gitleaks line and nothing else.
- *How to fix it:* add the manual search for hostnames, employer and client names, real tickets and personal data. (Content team advice.)

**7. Forgetting the pipeline logs**

- *How to spot it:* the repository has Actions runs from before it was cleaned.
- *How to fix it:* check them before going public, because "Actions history and logs will be visible to everyone." A fresh repository has no old runs. ([visibility](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility))

**8. Committing with `git add .`**

- *How to spot it:* files you did not mean to share, such as `.env` or a scan report, appear in the commit.
- *How to fix it:* add files by name, and put sensitive files in `.gitignore`. GitHub's prevention list says to avoid `git add .` and `git commit -a`. ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository))

**9. A README that works only on your machine**

- *How to spot it:* the reviewer test in an empty folder fails, or takes far longer than 10 minutes. Steps say "set up the environment" without saying how.
- *How to fix it:* list specific steps, name every required environment variable, show the expected output. ([makeareadme](https://www.makeareadme.com/)) This is the curse of knowledge. ([tech writing: audience](https://developers.google.com/tech-writing/one/audience))

**10. Absolute links in the README**

- *How to spot it:* links to your own files start with `https://github.com/...`.
- *How to fix it:* use relative links. Absolute links may not work in clones. ([about READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes))

**11. Assuming public means anyone may use it**

- *How to spot it:* there is no LICENSE file and the README says "feel free to use this".
- *How to fix it:* add a licence file at the root, or state clearly that no licence is offered. Without a licence, others cannot copy, distribute or make derivative works. ([licensing a repository](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository))

**12. Claims without numbers**

- *How to spot it:* the README says "accurate" or "robust" and shows no measurement.
- *How to fix it:* replace each adjective with a number from your 14.3 evaluation, and add a limits section. (Content team advice.)

**13. A talk that tours every feature**

- *How to spot it:* you cannot say the one idea in one sentence, or rehearsal runs past 10 minutes.
- *How to fix it:* pick the one idea, cut what does not serve it, rehearse aloud twice with a timer, and keep a recorded demo. (Content team advice.)

**14. Letting a tool or agent publish for you**

- *How to spot it:* a script or agent session contains `--public`, a visibility change or an article post, and you were not asked first.
- *How to fix it:* the publish step is manual and yours. Preparation can be automated. Publishing waits for your "approve". (Content team advice; see also the note for this topic in the curriculum.)

**15. No licence, or a licence you did not choose on purpose (added 2026-11, deepening)**

- *How to spot it:* there is no `LICENSE` file, or you copied one without reading its conditions.
- *How to fix it:* pick MIT or Apache-2.0 deliberately for a portfolio (3.10). Commit the file at the root and name it in the README. Do not pick GPL-3.0 unless you want derived works to stay open. ([choose a license](https://choosealicense.com/))

**16. Lockfile not committed, or `.venv` committed**

- *How to spot it:* `git status` shows no `uv.lock` tracked, or a `.venv` folder is staged.
- *How to fix it:* commit `uv.lock` and `.python-version`. Do not add `.venv`. uv excludes it automatically, so if it is staged, you forced it. ([uv layout](https://docs.astral.sh/uv/concepts/projects/layout/))

**17. Confusing `--locked` with `--frozen`**

- *How to spot it:* CI passes even though you changed `pyproject.toml` and did not run `uv lock`.
- *How to fix it:* use `--locked` in CI. It errors when the lockfile is stale. `--frozen` uses the lockfile without checking it is current. ([uv sync](https://docs.astral.sh/uv/concepts/projects/sync/))

**18. Thinking a new package release makes the lockfile stale**

- *How to spot it:* you re-run `uv lock` every day "to keep it fresh".
- *How to fix it:* a lockfile is out of date only when project metadata changes, such as a new dependency or changed constraint. ([uv sync](https://docs.astral.sh/uv/concepts/projects/sync/))

**19. An API key in a public workflow, or `pull_request_target` running fork code**

- *How to spot it:* `ANTHROPIC_API_KEY` appears in a workflow file, or a `pull_request_target` workflow checks out the pull request head.
- *How to fix it:* use `pull_request` and mock-mode tests only. Keep the token read-only. Never check out untrusted code in `pull_request_target` or `workflow_run`. ([secure use](https://docs.github.com/en/actions/reference/security/secure-use))

**20. Pasting untrusted input straight into a `run` script**

- *How to spot it:* `${{ github.event.pull_request.title }}` appears inside a `run:` block.
- *How to fix it:* assign it to an `env:` variable and read the variable in the script. The page calls this "the preferred approach". ([secure use](https://docs.github.com/en/actions/reference/security/secure-use))

**21. A badge that shows red or "no status"**

- *How to spot it:* the README badge fails, or the workflow file name in the URL is a full path.
- *How to fix it:* use only the file name, such as `ci.yml`. Add the badge only when the run is green. Private repositories' badges cannot be accessed externally, so check after going public. ([status badge](https://docs.github.com/en/actions/how-tos/monitor-workflows/add-a-status-badge))

**22. A reviewer run that can spend money by surprise**

- *How to spot it:* the default command makes live calls, or there is no cap and no estimate.
- *How to fix it:* default to mock mode, require `--live`, cap calls in code, and tell reviewers to set their own Console spend limit first. If a reviewer hits their own limit they get HTTP 400. At the tier cap they get HTTP 429 with no `retry-after`. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))

**23. A talk that starts with an outline or ends with future work**

- *How to spot it:* slide 2 is an agenda, or the last slide is a roadmap.
- *How to fix it:* open with motivation and an example. End on the summary slide, which also stays up during questions. ([Washington](https://homes.cs.washington.edu/~mernst/advice/giving-talk.html), [Columbia](https://www.cs.columbia.edu/~hgs/etc/talk-hints.html))

**24. Making up an answer in the question time**

- *How to spot it:* you hear yourself guessing.
- *How to fix it:* repeat the question, then say "I don't know" if you do not. The Washington page says that causes less trouble than blathering or inventing an answer. ([Washington](https://homes.cs.washington.edu/~mernst/advice/giving-talk.html))

**25. Slides with too much on them**

- *How to spot it:* more than six or seven lines on a slide, fonts under 16 pt, or no slide numbers.
- *How to fix it:* cut lines, enlarge the font, number the slides. ([Columbia](https://www.cs.columbia.edu/~hgs/etc/talk-hints.html))

**26. An article with no scope and no summary first**

- *How to spot it:* the thesis appears in paragraph five, and the article does not say which tag of the repository it describes.
- *How to fix it:* define scope and non-scope, name the audience, summarise first, and link the pinned repository at the exact tag. ([tech writing: documents](https://developers.google.com/tech-writing/one/documents))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. You removed an API key from a file two months ago. Why can it still become public when you change the repository's visibility? Give the order of the actions you take if it does leak, and say why that order and not the reverse.
2. GitHub has push protection and free secret scanning on public repositories. Why does this lesson still make you run gitleaks yourself, do a manual search, and create the repository as private first? Name one thing each automatic safeguard does not cover.
3. A reviewer has ten minutes and no API key. Describe what they must be able to do with your repository, how you test that before publishing, and how the "curse of knowledge" explains the problems you are likely to find. Then say the one idea of your 10-minute talk in a single sentence.

Added 2026-11 (deepening):

4. A friend asks which licence to put on your portfolio repository. Compare MIT, Apache-2.0 and GPL-3.0 in your own words, state your default, and say what a repository with no licence means for someone who wants to reuse it.
5. Explain what happens to your CI when a stranger opens a pull request from a fork. Cover which secrets and token rights the run gets, why `pull_request_target` is risky, and what you did so that a reviewer or a stranger cannot cause you or themselves a surprise bill.
6. Your 10-minute talk is tomorrow. Say how you will pace the slides given that two sources disagree, what you will open and close with, what you will do if the live demo fails, and how you will answer a question you cannot answer.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Setting repository visibility — https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility
- gh repo create — https://cli.github.com/manual/gh_repo_create
- About READMEs — https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes
- Make a README (community source) — https://www.makeareadme.com/
- Licensing a repository — https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository
- Choose a License: no permission — https://choosealicense.com/no-permission/
- About push protection — https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection
- About secret scanning — https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning
- Supported secret scanning patterns — https://docs.github.com/en/code-security/secret-scanning/introduction/supported-secret-scanning-patterns
- Removing sensitive data from a repository — https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
- gitleaks README — https://github.com/gitleaks/gitleaks
- Technical Writing One: Audience — https://developers.google.com/tech-writing/one/audience

Added 2026-11 (deepening):

- Choose a License — https://choosealicense.com/
- MIT — https://choosealicense.com/licenses/mit/
- Apache-2.0 — https://choosealicense.com/licenses/apache-2.0/
- GPL-3.0 — https://choosealicense.com/licenses/gpl-3.0/
- uv project layout — https://docs.astral.sh/uv/concepts/projects/layout/
- uv syncing and locking — https://docs.astral.sh/uv/concepts/projects/sync/
- uv Python versions — https://docs.astral.sh/uv/concepts/python-versions/
- Codespaces: introduction to dev containers — https://docs.github.com/en/codespaces/setting-up-your-project-for-codespaces/adding-a-dev-container-configuration/introduction-to-dev-containers
- devcontainer.json reference — https://containers.dev/implementors/json_reference/
- Add a status badge — https://docs.github.com/en/actions/how-tos/monitor-workflows/add-a-status-badge
- Using secrets in GitHub Actions — https://docs.github.com/en/actions/security-guides/using-secrets-in-github-actions
- Events that trigger workflows — https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- Secure use reference — https://docs.github.com/en/actions/reference/security/secure-use
- Approving workflow runs from public forks — https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-workflow-runs/approving-workflow-runs-from-public-forks
- Building and testing Python (Actions) — https://docs.github.com/en/actions/tutorials/build-and-test-code/python
- Claude API rate limits and spend limits — https://platform.claude.com/docs/en/api/rate-limits
- Spend limits API (early access) — https://platform.claude.com/docs/en/api/beta/organization/spend_limits/set
- Community health files — https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/creating-a-default-community-health-file
- Contributing guidelines — https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/setting-guidelines-for-repository-contributors
- Security policy — https://docs.github.com/en/code-security/getting-started/adding-a-security-policy-to-your-repository
- About code owners — https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners
- Issue and pull request templates — https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/about-issue-and-pull-request-templates
- Managing releases — https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository
- Technical Writing One: Documents — https://developers.google.com/tech-writing/one/documents
- Pinning items to your profile — https://docs.github.com/en/account-and-profile/how-tos/profile-customization/pinning-items-to-your-profile
- Classifying your repository with topics — https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics
- Managing your profile README — https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme
- How to give a technical presentation (Washington) — https://homes.cs.washington.edu/~mernst/advice/giving-talk.html
- Hints for Giving Technical Talks (Columbia) — https://www.cs.columbia.edu/~hgs/etc/talk-hints.html

The brief notes that these pages were read through a tool that returns a processed summary, not raw text. Quotes are as that tool returned them.

**Not verified in the brief — check before relying on it**

- **The 10-minute split has no source.** General talk craft now comes from the Washington and Columbia pages (section 6). Neither covers short talks or demos, and they disagree on slide pace. The Peyton Jones paper "How to give a good research talk" (1993) could not be read beyond its abstract and is not used. The 10-minute shape, the slide count of 8 to 10, and the audience and demo advice are content team advice only.
- The example commands were adapted from the docs and have not been run.
- Whether the shortened `gitleaks git -v` covers every branch, since the brief dropped the page's `--log-opts="--all ..."`.
- Install steps for the `gh` CLI and for `pre-commit` were not opened. The brief records `brew install gitleaks` (macOS) and a Docker image for gitleaks only. ([gitleaks](https://github.com/gitleaks/gitleaks))
- The names and contents of your 14.3 outputs. No 14.3 lesson existed when this was written.
- Employer or legal rules on publishing work-derived code were not researched.
- How to publish an article on any particular platform is not in the brief. Licence choice is now covered in 3.10, but the pages state terms only and do not recommend a licence for portfolios. The decision rule is our reading.
- Added 2026-11, not verified: the exact `uv sync --locked` error text; install commands for uv and `gh` and `gh` authentication; Codespaces pricing; which contributors need fork-run approval; private vulnerability reporting; whether pinned items must be public; the `run:` lines of GitHub's intermediate-environment example; any official page on mock modes, one-command runs or Dockerfile routes for agent projects. The Python workflow versions (`checkout@v6`, `setup-python@v5`) came from a fetch tool that adapted the sample, so check them.
- Mock mode, reviewer cost caps, the public CI recipe as a whole, and the hygiene-file choices are content team advice (Experimental), not statements from the docs.
- The approval gate, the fresh-repository pattern, the pre-publish checklist, the reviewer test and the article shape are content team advice, not statements from the docs.
