# 16.4 Cheat sheet: Public proof and technical presentation

**What it is:** publish one project or write-up that a stranger can read and run, then present it in 10 minutes, with nothing public until you say "approve".

**Labels:** repo, README, licence, secret hygiene = **Established**. "AI-detected passwords" in push protection = **Emerging** (GitHub: public preview). Talk structure and the approval gate = content team advice, no source label. Example commands are **not run by the content team** (learning prototype, verify in the lab). The `.pre-commit-config.yaml` is copied unchanged from the gitleaks page.

## 1. Key terms

| Term | Meaning |
|---|---|
| Public proof | Work a stranger can open and check without asking you |
| Reviewer | The stranger: little time, does not know your project |
| Visibility | GitHub setting: who can see a repo (private or public) |
| Fork | Someone else's own copy of your repo; you cannot control or delete it |
| History | Every commit ever made; publishing the repo publishes all of it |
| Secret | Any value that grants access (API key, password, token) |
| gitleaks | Local tool that scans a git repo for secrets |
| Push protection | GitHub feature that blocks hardcoded credentials before they reach a repo |
| Secret scanning | GitHub feature, free on public repos; runs after the repo is public |
| Pre-commit hook | Check git runs on each commit; failure stops the commit |
| Rotate | Cancel the old credential and issue a new one |
| README | Front-page file of the repo; for a reviewer it is the product |
| Licence | File saying what others may do with your code |
| Curse of knowledge | Experts forget what novices do not know, so steps get skipped |
| Approval gate | Point where work stops until a person says yes |

## 2. How it works

1. Decide the reader: 3-4 lines (who, how much they know, what they must be able to do).
2. Start clean: new folder, new `git init`, copy only what should be public.
3. Write README, LICENSE, `.env.example` (names only), `.gitignore`.
4. Run the pre-publish checklist (gitleaks plus manual search plus synthetic-data check).
5. Anything found: remove it, rotate any key involved, run the checklist again.
6. Create the repo as **private**, push.
7. Reviewer test: clone to an empty folder, follow only the README, time it (aim under 10 min to a first passing test). Stuck or slow: fix the README.
8. Gate: look at checklist results and the file list. Say "approve" or do not.
9. Change visibility by hand (Settings, Danger Zone, Change visibility).
10. Give the 10-minute talk.

```
Project 2 (14.3) -> audience -> fresh repo -> README/LICENSE/.env.example
 -> checklist --leak?--> remove + rotate --> back to checklist
 -> clean -> PRIVATE repo -> reviewer test -> approve? -> public -> talk
```

## 3. Syntax and commands

```bash
gitleaks git -v                                   # scan current dir; 0 = clean
echo "gitleaks exit code: $?"
gitleaks git --report-path ../gitleaks-report.json  # report OUTSIDE project
gh repo create my-project --private --source=. --remote=upstream --push
# STOP. No --public. Visibility changes in the browser after "approve".
```

```yaml
# .pre-commit-config.yaml  (then: pre-commit install)
repos:
  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.24.2
    hooks:
      - id: gitleaks
```

```bash
SKIP=gitleaks git commit -m "..."     # skip hook once; have a reason you could say aloud
git-filter-repo --sensitive-data-removal --invert-paths --path PATH-TO-YOUR-FILE-WITH-SENSITIVE-DATA
git push --force --mirror origin      # then contact GitHub Support
```

- `gh repo create [<name>] [flags]`; non-interactive needs a name plus `--public`, `--private` or `--internal`. Other flags: `--source/-s`, `--remote/-r`, `--push`, `--license/-l` (keywords: `gh repo license list`), `--gitignore/-g`.
- README location precedence: `.github`, then root, then `docs`. Licence file: `LICENSE.txt`, `LICENSE.md` or `LICENSE.rst` at the root.
- README skeleton sections: Project name, What it does, Get started, Results, Limits and what failed, Help and maintainer, Licence.

## 4. Decision rules

- Use a **fresh repo** when old history may hold secrets, real data or client names; not when you need your commit story (existing repo keeps every old commit).
- Use **`--private` first** to get a place for the reviewer test and a gate; not `--public` at creation (one step shorter, no gate).
- Use a **repository** for stronger proof (it can be run); use an **article** when you cannot expose code or want a quicker read. Same gate and audience rules apply.
- **Rotate first** on any leak; rewrite history only if the data must still be removed.
- Add a **licence** if you want others to use the code; with none, you keep all rights. Or state in the README that no licence is offered. Which licence: see section 6b (our default MIT).
- Use `gitleaks git`, not `gitleaks detect`.
- **Do not publish** if: employer confidential or personal data is involved, employer rules are unclear, any checklist line is unresolved, or you have not approved. Doubt at the gate means "no".
- Do not pick "I'll fix it later" when push protection blocks a public push.

## 5. Common mistakes

- Deleted the secret from the file only -> it is still in old commits; rotate, then fresh repo or `git-filter-repo`.
- Rewrote history before rotating -> rotate first; rewriting cannot reach others' clones.
- `--public` at creation -> `--private`, checklist, reviewer test, then flip after approval.
- Read exit `1` as "one leak" -> it means leaks or an error; read the output; only `0` is clean.
- Used `gitleaks detect` -> use `gitleaks git`.
- Trusted the scanner alone -> add manual search (hostnames, employer/client names, tickets, personal data).
- Forgot pipeline logs -> they become public; check them (a fresh repo has none).
- `git add .` / `git commit -a` -> add files by name; sensitive files in `.gitignore`.
- README works only on your machine -> specific numbered steps, named env vars, expected output.
- Absolute links to own files -> use relative links (`./docs/...`).
- Public assumed to mean free to use -> add LICENSE or state none is offered.
- Adjectives without numbers -> use 14.3 numbers and add a limits section.
- Talk tours every feature -> one idea in one sentence, rehearse twice with a timer, keep a recorded demo.
- Tool or agent publishes for you -> publishing is manual; only preparation is automated.
- (added 2026-11) No licence or accidental licence -> pick MIT or Apache-2.0 on purpose.
- Lockfile or `.python-version` not committed, `.venv` committed -> commit the first two, never `.venv`.
- `--frozen` in CI -> use `--locked` so a stale lockfile fails.
- API key in a public workflow, or `pull_request_target` running fork code -> `pull_request`, mock tests, read-only token.
- Untrusted input inline in `run` -> pass via `env:`.
- Reviewer run can spend by surprise -> mock default, `--live`, call cap, own Console limit.
- Talk opens with an outline or ends on future work; invented answers in Q&A -> motivation first, summary last, say "I don't know".

## 6. Numbers and limits

- gitleaks exit codes: `0` no leaks, `1` leaks or error, `126` unknown flag (gitleaks README).
- `detect` deprecated in v8.19.0; hook example `rev: v8.24.2` (page as of 2026-11-25, not necessarily latest; `pre-commit autoupdate` to update).
- `git-filter-repo` 2.47 or later for `--sensitive-data-removal` (GitHub removing-sensitive-data page).
- README content beyond 500 KiB is truncated on GitHub (about READMEs).
- Reviewer test: under 10 minutes to a first passing test (content team advice).
- Talk, 10 min (content team suggestion): problem 1, design 2, demo 3, results plus one failure 2, decisions and trade-offs 1, next steps 1.
- Going public effects: code visible to all, anyone can fork, Actions history and logs visible, stars and watchers erased, changes published as activity, all push rulesets disabled.
- User push protection: on by default, GitHub.com only, public repos only. Repo-level push protection: off by default, needs GitHub Secret Protection.
- Push protection bypass reasons: "It's used in tests", "It's a false positive", "I'll fix it later"; each creates an alert and audit log entry.
- Pre-publish checklist is 9 lines (gitleaks 0; no tracked `.env`; manual search; synthetic data; keys rotated; `.env.example` names only; LICENSE or no-licence note; safe pipeline logs; no employer confidential or personal data).

## 6b. Added 2026-11 (deepening): key facts

Maturity: licences, lockfiles, Actions security, hygiene files, talk craft = Established. API-set spend limits = Emerging (early access). Mock mode, reviewer cost caps, public CI recipe = Experimental (our practice).

**Licence** (choosealicense.com; pages give terms, no portfolio recommendation)

| | MIT | Apache-2.0 | GPL-3.0 |
|---|---|---|---|
| Kind | permissive | permissive | strong copyleft |
| Conditions | licence + copyright notice | notice; state changes | disclose source; same licence; notice; state changes |
| Patents | none listed | express grant; ends if user sues | patent grant |

Our default: MIT; Apache-2.0 for a patent grant; GPL only to force derivatives open. Not legal advice.

**Reproducibility (uv)**

```bash
uv python pin 3.12     # creates .python-version (use a version number)
uv lock                # uv.lock: commit it; never commit .venv
uv sync --locked       # error if lockfile stale; --frozen = no check
uv run pytest -m "not live"   # uv run locks and syncs first
```

- Lockfile stale = project metadata changed (new dependency, changed constraint), not new package releases. `--locked` error text not documented.
- `.python-version` beats `requires-python`; `uv python install` with no version reads it.
- devcontainer: `.devcontainer/devcontainer.json`; `image`, `postCreateCommand`, `containerEnv` (rebuild needed), `remoteEnv` (no rebuild). No `secrets` property documented.
- Mock mode: `USE_MOCK=1`, stub client, `live` pytest marker skipped by default (no official source).

**Public CI**

- Badge: `https://github.com/OWNER/REPO/actions/workflows/ci.yml/badge.svg` (file name only; `?branch=`, `?event=push`). Private repo badges not reachable externally.
- Fork PRs: no secrets except `GITHUB_TOKEN`, which is read-only on `pull_request`.
- Avoid `pull_request_target` (base-repo context, may have write access and secrets); never check out untrusted code in it or `workflow_run`.
- Set `permissions: contents: read`. Untrusted input (PR title) goes through `env:`, not inline in `run`.
- Fork runs may need maintainer approval (which contributors: not documented).
- No `ANTHROPIC_API_KEY` in a public workflow; run mock-mode tests only.

**Spend**

- Tier caps per month: Start $500, Build $1,000, Scale $200,000.
- Own limit: Console, Spend limits. Hit it: HTTP 400 `invalid_request_error`. Tier cap: HTTP 429 `rate_limit_error`, `enforced_spend_limit_reached`, no `retry-after`, resumes 00:00 UTC on the 1st.
- Spend-limits API (`POST /v1/organizations/spend_limits`, `amount` in minor units): early access.
- Nothing protects a reviewer's key: default to mock, require `--live`, cap calls, print worst-case estimate.

**Hygiene and release**

- Files: `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `SUPPORT.md` in root, `.github` or `docs`; templates in `.github/ISSUE_TEMPLATE` (`.md` needs `name:`, `about:`; `.yml` needs `name:`, `description:`).
- CODEOWNERS: `.github/`, root or `docs/`; later lines win; under 3 MB; owners need write access.
- Release: `gh release create v0.1.0 --title ... --notes ...` after approval.
- Distribution: pin up to 6; topics lowercase/digits/hyphens, max 50 chars, max 20; profile README repo = your username.

**Talk craft**

- Washington: about 1 slide/min; start with motivation, no outline slide, do not end on future work; repeat the question; say "I don't know"; rehearse aloud.
- Columbia: at most 6-7 lines per slide, 16 pt+, number slides, roughly 2 min/slide, backup copy, summary slide during questions.
- They disagree on pace: treat as 1 to 2 min per slide (about 5 to 10 slides for 10 minutes). Neither covers short talks or demos.
- Ours: recorded demo fallback, expect cost / failure / "why not X" questions, tailor to hiring manager vs engineer.

**Article route:** thesis, scope and non-scope, summary first, one diagram, one results table, "what failed", link to the tag or commit.

## 7. Interview one-liners

- **Before going public?** Fresh repo, gitleaks (only `0` is clean), manual search, synthetic data, rotate touched keys, check logs, private first plus reviewer test, then my explicit approval.
- **Key committed then deleted, safe?** No, it is in the old commit. Rotate first (works on forks and clones I cannot reach), then fresh repo or `git-filter-repo`.
- **Why more than GitHub scanning?** Scanners match patterns, not meaning; scanning runs after the repo is public; user push protection does not cover a private push. The local scan is the one I control.
- **How do you know a reviewer can run it?** Empty folder, README only, timed under 10 min, with a no-key mock route and `ANTHROPIC_API_KEY` named; each stuck point is the curse of knowledge.
- **10-minute version?** One idea in one sentence, a demo with a recorded fallback, measured numbers plus one real failure, rehearsed aloud twice with a timer.

## 8. Links

- Secure use of Actions: https://docs.github.com/en/actions/reference/security/secure-use
- uv sync and lockfile: https://docs.astral.sh/uv/concepts/projects/sync/
- Choose a License: https://choosealicense.com/
- Claude rate and spend limits: https://platform.claude.com/docs/en/api/rate-limits
- Talk advice: https://homes.cs.washington.edu/~mernst/advice/giving-talk.html and https://www.cs.columbia.edu/~hgs/etc/talk-hints.html
- Removing sensitive data (leak response): https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
- gitleaks README: https://github.com/gitleaks/gitleaks
- Setting repository visibility: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility

## 9. Explain it back (revision prompts)

Answer aloud, without looking at the lesson (lesson section 9).

1. You removed an API key from a file two months ago. Why can it still become public when visibility changes? What order do you act in if it leaks, and why that order?
2. Why run gitleaks yourself, do a manual search and create the repo as private first, given push protection and free secret scanning? Name one thing each automatic safeguard does not cover.
3. A reviewer has ten minutes and no API key: what must they be able to do, how do you test it before publishing, and how does the curse of knowledge explain the problems you find? State the one idea of your talk in a single sentence.
