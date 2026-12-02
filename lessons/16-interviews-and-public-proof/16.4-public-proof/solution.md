Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 16.4 Worked reference answers

Code here is a learning prototype. Your version may differ and still be right. Grade yours with `rubric.md`, not by matching this line for line.

---

## Part A — reference `publish_check.py`

```python
"""publish_check.py - pre-publish checker. Learning prototype.
Reads files only. It never publishes."""
import argparse
import os
import re
import sys

SKIP_DIRS = {".git"}
README_DIRS = [".github", ".", "docs"]
LICENCE_NAMES = {"LICENSE", "LICENSE.txt", "LICENSE.md", "LICENSE.rst"}
REQUIRED_HEADINGS = ["what it does", "get started", "help", "maintainer"]


def list_files(root):
    found = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for name in filenames:
            found.append(os.path.relpath(os.path.join(dirpath, name), root))
    return sorted(found)


def read_text(root, rel):
    with open(os.path.join(root, rel), encoding="utf-8", errors="ignore") as fh:
        return fh.read()


def find_readme(root):
    for d in README_DIRS:  # precedence: .github, root, docs
        path = os.path.join(root, d, "README.md")
        if os.path.isfile(path):
            return os.path.relpath(path, root)
    return None


# Each check takes ctx and returns (ok, reason).

def check_readme_exists(ctx):
    if ctx["readme"]:
        return True, ""
    return False, "no README.md in .github, the root or docs"


def check_readme_sections(ctx):
    if not ctx["readme"]:
        return False, "no README to check"
    headings = [line.lstrip("#").strip().lower()
                for line in ctx["readme_text"].splitlines() if line.startswith("#")]
    missing = [h for h in REQUIRED_HEADINGS if not any(h in x for x in headings)]
    if missing:
        return False, "add headings for: " + ", ".join(missing)
    return True, ""


def check_readme_placeholders(ctx):
    found = re.findall(r"<[^<>\n]* [^<>\n]*>", ctx["readme_text"])
    if found:
        return False, "placeholder left in README: " + found[0]
    return True, ""


def check_readme_relative_links(ctx):
    links = re.findall(r"\]\(([^)\s]+)\)", ctx["readme_text"])
    bad = [x for x in links if x.startswith(ctx["own_url"])]
    if bad:
        return False, "use a relative link (./...) instead of: " + bad[0]
    return True, ""


def check_licence(ctx):
    if any(f in LICENCE_NAMES for f in ctx["files"]):
        return True, ""
    if re.search(r"no licen[cs]e", ctx["readme_text"], re.IGNORECASE):
        return True, ""
    return False, "add a root LICENSE file or say in the README that no licence is offered"


def check_env_not_present(ctx):
    problems = []
    if ".env" in ctx["files"]:
        problems.append(".env is in the folder")
    gitignore = []
    if ".gitignore" in ctx["files"]:
        gitignore = [x.strip() for x in read_text(ctx["root"], ".gitignore").splitlines()]
    if ".env" not in gitignore:
        problems.append(".gitignore has no .env line")
    if problems:
        return False, "; ".join(problems)
    return True, ""


def check_env_example(ctx):
    if ".env.example" not in ctx["files"]:
        return False, "no .env.example"
    for n, line in enumerate(read_text(ctx["root"], ".env.example").splitlines(), 1):
        s = line.strip()
        if not s or s.startswith("#"):
            continue
        if not re.fullmatch(r"[A-Z_][A-Z0-9_]*=", s):
            return False, f".env.example line {n} must be NAME= with no value"
    return True, ""


def check_secret_pattern(ctx):
    pattern = re.compile(ctx["secret_regex"])
    hits = []
    for rel in ctx["files"]:
        for n, line in enumerate(read_text(ctx["root"], rel).splitlines(), 1):
            if pattern.search(line):
                hits.append(f"{rel}:{n}")  # location only, never the value
    if hits:
        return False, "secret-like value at " + ", ".join(hits)
    return True, ""


def check_blocklist_terms(ctx):
    hits = []
    for rel in ctx["files"]:
        text = read_text(ctx["root"], rel).lower().splitlines()
        for n, line in enumerate(text, 1):
            for term in ctx["blocklist"]:
                if term in line:
                    hits.append(f"{rel}:{n} ({term})")
    if hits:
        return False, "blocked term at " + ", ".join(hits)
    return True, ""


def check_scan_report(ctx):
    hits = [f for f in ctx["files"]
            if os.path.basename(f).lower().startswith("gitleaks-report")]
    if hits:
        return False, "move the report outside the project: " + ", ".join(hits)
    return True, ""


CHECKS = [
    ("readme_exists", check_readme_exists),
    ("readme_sections", check_readme_sections),
    ("readme_placeholders", check_readme_placeholders),
    ("readme_relative_links", check_readme_relative_links),
    ("licence", check_licence),
    ("env_not_present", check_env_not_present),
    ("env_example", check_env_example),
    ("secret_pattern", check_secret_pattern),
    ("blocklist_terms", check_blocklist_terms),
    ("scan_report", check_scan_report),
]


def build_context(args):
    root = args.folder
    files = list_files(root)
    readme = find_readme(root)
    with open(args.blocklist, encoding="utf-8") as fh:
        blocklist = [x.strip().lower() for x in fh if x.strip()]
    return {
        "root": root,
        "files": files,
        "readme": readme,
        "readme_text": read_text(root, readme) if readme else "",
        "own_url": args.own_url,
        "secret_regex": args.secret_regex,
        "blocklist": blocklist,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("folder")
    parser.add_argument("--own-url", required=True)
    parser.add_argument("--blocklist", required=True)
    parser.add_argument("--secret-regex", required=True)
    args = parser.parse_args()

    ctx = build_context(args)
    failed = False
    for name, fn in CHECKS:
        ok, reason = fn(ctx)
        if ok:
            print(f"PASS {name}")
        else:
            failed = True
            print(f"FAIL {name}: {reason}")

    if failed:
        print("Checks failed. Nothing is published.")
        return 1

    print("WOULD BE PUBLIC:")
    for rel in ctx["files"]:
        print(rel)
    try:
        answer = input("Type approve to record approval: ")
    except EOFError:
        answer = ""
    if answer == "approve":
        print("Approval recorded. This tool does not publish. Change visibility yourself.")
        return 0
    print("Not approved. Nothing is published.")
    return 2


if __name__ == "__main__":
    sys.exit(main())
```

### Why it is built this way

- **Ten small functions and a `CHECKS` list.** Each check has one job and one name, and the list fixes the order. Adding an eleventh check means one function and one line. This is the readability gain a single long function would lose.
- **Same reader-first shape as the lesson.** Every failure message says what to fix, because the lesson's point is that the author forgets what is missing. The checker acts as the stranger.
- **`secret_pattern` reports `file:line` only.** A scanner output that quotes the secret is a second copy of the secret (the lesson says a gitleaks report can do this). The checker never writes the matched text anywhere.
- **`blocklist_terms` exists because scanners find patterns, not meaning.** The lesson says a client's name is not a secret format. The tool forces you to supply the list, so the manual search cannot be skipped by omission. The `--blocklist` file belongs outside the project so it is never published.
- **`.git` is skipped in the file scan, not in your thinking.** The tool checks the working files only. History is the job of `gitleaks git -v`, and of the fresh-repository habit. The tool says nothing about history, so Part B still needs the gitleaks run.
- **Gate shape.** Failure exits `1` before any prompt, so there is no path from "failed" to "approve". Only the exact word `approve` passes, and end of input counts as "no", so a pipe or script cannot approve by accident. Exit `2` for "not approved" lets another script tell "refused" from "failed". After approval the tool only prints. The visibility change stays manual and yours.
- **No `subprocess`, no `os.system`, no `--public`.** The tool can prepare. It cannot publish. This matches the lesson's rule that an agent or script may prepare a checklist and show what will become public, and never publishes.

### Known limits of this reference

- The placeholder regex also matches an HTML tag that has an attribute, such as `<a href="x">`. It is a prototype rule.
- The tool reads every file as text. A binary file with no matching text passes silently.
- The licence check accepts the phrase "no licence" anywhere in the README, including in a sentence that says something else.
- It cannot judge whether the README is good. Only the reviewer test does that.

### Expected results from the checks

- Good project with `echo approve`: ten `PASS`, the file list, then `Approval recorded...`, exit `0`. With `echo yes` or `/dev/null`: exit `2`.
- Bad project: nine `FAIL`, exit `1`, no prompt. The `FAIL secret_pattern` line shows `.env:1` and `config.py:1`, and never the text `FAKEKEY-...`.
- Mutations: each fails exactly the named check. In the `AcmeCorp` mutation the line shows the file, the line number and the word `acmecorp`.

---

## Part C — reference `repro_check.py` (added 2026-11, deepening)

```python
"""repro_check.py - reproducibility and public CI checker. Learning prototype.
Reads files only. It never runs uv, git or gh."""
import os
import re
import sys

VERSION_RE = re.compile(r"\d+\.\d+(\.\d+)?")
ENV_LINE_RE = re.compile(r"^\s+[A-Z_][A-Z0-9_]*:\s")
BADGE_RE = re.compile(r"actions/workflows/([^)\s]+)/badge\.svg")


def read(folder, rel):
    with open(os.path.join(folder, rel), encoding="utf-8", errors="ignore") as fh:
        return fh.read()


def load_workflows(folder):
    rel_dir = os.path.join(".github", "workflows")
    full = os.path.join(folder, rel_dir)
    if not os.path.isdir(full):
        return {}
    return {name: read(folder, os.path.join(rel_dir, name))
            for name in sorted(os.listdir(full)) if name.endswith((".yml", ".yaml"))}


def load_readme(folder):
    path = os.path.join(folder, "README.md")
    return read(folder, "README.md") if os.path.isfile(path) else ""


# Each check takes ctx and returns (ok, reason).

def check_lockfile(ctx):
    if os.path.isfile(os.path.join(ctx["folder"], "uv.lock")):
        return True, ""
    return False, "no uv.lock at the root; run uv lock and commit it"


def check_python_pin(ctx):
    path = os.path.join(ctx["folder"], ".python-version")
    if not os.path.isfile(path):
        return False, "no .python-version; run uv python pin 3.12"
    lines = read(ctx["folder"], ".python-version").splitlines()
    first = lines[0].strip() if lines else ""
    if VERSION_RE.fullmatch(first):
        return True, ""
    return False, f".python-version must hold a version number, got {first!r}"


def check_venv_absent(ctx):
    if os.path.isdir(os.path.join(ctx["folder"], ".venv")):
        return False, ".venv folder is present; do not publish it"
    return True, ""


def check_ci_locked(ctx):
    if not ctx["workflows"]:
        return False, "no workflow files in .github/workflows"
    text = "\n".join(ctx["workflows"].values())
    if "--frozen" in text:
        return False, "uses --frozen, which does not check the lockfile is current; use uv sync --locked"
    if "uv sync --locked" not in text:
        return False, "no 'uv sync --locked' step"
    return True, ""


def files_containing(ctx, needle):
    return [name for name, text in ctx["workflows"].items() if needle in text]


def check_ci_no_key(ctx):
    hits = files_containing(ctx, "ANTHROPIC_API_KEY")
    if hits:
        return False, "ANTHROPIC_API_KEY in: " + ", ".join(hits)
    return True, ""


def check_ci_no_prt(ctx):
    hits = files_containing(ctx, "pull_request_target")
    if hits:
        return False, "pull_request_target in: " + ", ".join(hits)
    return True, ""


def check_ci_permissions(ctx):
    problems = []
    for name, text in ctx["workflows"].items():
        lines = text.splitlines()
        issues = []
        if not any(line.startswith("permissions:") for line in lines):
            issues.append("no top-level permissions:")
        if "contents: read" not in text:
            issues.append("no contents: read")
        if "contents: write" in text:
            issues.append("contents: write")
        if issues:
            problems.append(f"{name}: " + "; ".join(issues))
    if problems:
        return False, " | ".join(problems)
    return True, ""


def check_ci_untrusted_inline(ctx):
    hits = []
    for name, text in ctx["workflows"].items():
        for n, line in enumerate(text.splitlines(), 1):
            if "${{ github.event." in line and not ENV_LINE_RE.match(line):
                hits.append(f"{name}:{n}")
    if hits:
        return False, "untrusted input pasted inline at " + ", ".join(hits)
    return True, ""


def check_badge(ctx):
    for match in BADGE_RE.finditer(ctx["readme"]):
        target = match.group(1)
        if "/" in target or not target.endswith((".yml", ".yaml")):
            return False, f"badge URL must use the workflow file name only, got {target}"
    return True, ""


def check_readme_cost_note(ctx):
    if "--live" in ctx["readme"] and "spend limit" in ctx["readme"].lower():
        return True, ""
    return False, "README must mention --live and tell reviewers to set their own spend limit"


CHECKS = [
    ("lockfile", check_lockfile),
    ("python_pin", check_python_pin),
    ("venv_absent", check_venv_absent),
    ("ci_locked", check_ci_locked),
    ("ci_no_key", check_ci_no_key),
    ("ci_no_prt", check_ci_no_prt),
    ("ci_permissions", check_ci_permissions),
    ("ci_untrusted_inline", check_ci_untrusted_inline),
    ("badge", check_badge),
    ("readme_cost_note", check_readme_cost_note),
]


def main():
    folder = sys.argv[1]
    ctx = {"folder": folder, "workflows": load_workflows(folder), "readme": load_readme(folder)}
    failed = False
    for name, fn in CHECKS:
        ok, reason = fn(ctx)
        if ok:
            print(f"PASS {name}")
        else:
            failed = True
            print(f"FAIL {name}: {reason}")
    if failed:
        print("Reproducibility checks failed.")
        return 1
    print("All reproducibility checks passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

### Expected output

Good fixture: ten `PASS` lines in the order of the table, then `All reproducibility checks passed.` and exit `0`.

Bad fixture (exit `1`):

```
FAIL lockfile: no uv.lock at the root; run uv lock and commit it
FAIL python_pin: .python-version must hold a version number, got 'latest'
FAIL venv_absent: .venv folder is present; do not publish it
FAIL ci_locked: uses --frozen, which does not check the lockfile is current; use uv sync --locked
FAIL ci_no_key: ANTHROPIC_API_KEY in: ci.yml
FAIL ci_no_prt: pull_request_target in: ci.yml
FAIL ci_permissions: ci.yml: no top-level permissions:; no contents: read
FAIL ci_untrusted_inline: untrusted input pasted inline at ci.yml:12, ci.yml:14
FAIL badge: badge URL must use the workflow file name only, got .github/workflows/ci.yml
FAIL readme_cost_note: README must mention --live and tell reviewers to set their own spend limit
Reproducibility checks failed.
```

### Why it is built this way

- **Same shape as Part A.** One small function per check and a list that fixes the order. A new rule is one function and one line.
- **`ci_locked` rejects `--frozen` outright.** The docs say `--frozen` uses the lockfile without checking it is current, and `--locked` errors if it is stale. A CI that uses `--frozen` can stay green while a reviewer's `--locked` run fails. That is debug fault 4.
- **`ci_untrusted_inline` allows only environment-style assignment lines.** The docs call passing untrusted input through an intermediate `env:` variable "the preferred approach". The rule is a line-level approximation. It does not parse YAML, so it also flags a lowercase key such as `ref: ${{ github.event... }}`, which is the right outcome for the bad fixture's checkout line.
- **`ci_no_key` and `ci_no_prt` are plain text searches.** They are crude on purpose. A comment that mentions `pull_request_target` would fail, which errs on the safe side. Secrets are not passed to the runner for fork pull requests, but logs are public and `pull_request_target` runs in the base repository context, so neither word belongs in a portfolio workflow.
- **`badge` reads the target between `workflows/` and `/badge.svg`.** The docs give the file name, not the full path. A target containing a slash is the full-path mistake.
- **`readme_cost_note` is a weak proxy.** It checks that the words exist, not that the instruction is good. The reviewer test judges that.

### Known limits of this reference

- No YAML parsing. A multi-line `run: |` block that contains `${{ github.event.` is caught per line, but an indented block line that happens to look like `NAME: value` would be wrongly allowed (false negative). A commented-out line that contains `--frozen` is wrongly flagged (false positive).
- `permissions:` is only checked at column 0. A job-level block alone fails this check even if it is valid.
- It cannot tell whether `uv.lock` is up to date. Only `uv lock --check` or `uv sync --locked` knows, and this tool never runs uv.
- Nothing here protects a third party's key. That is the job of the call cap and the reviewer's own Console limit.

---

## Part B — reference notes

Part B is your own work, so there is no single answer. Here is what a strong version looks like.

**AUDIENCE.md (example for a different synthetic project)**

1. Reader: a hiring engineer who builds agent systems and has ten minutes.
2. Distance: knows agents in general, knows nothing about my project's design.
3. Tasks: run the tests with no API key; say what the project found and how well.
4. What I know that they do not: why the reviewer agent has two steps, and which planted defects it misses.

**Strong README features:** the first sentence says what it does and why it is useful; numbered steps with the exact commands; the variable `ANTHROPIC_API_KEY` named; a no-key mock route with the real expected output pasted in; a Results table with planted defects found, cost and number of runs; a "Limits and what failed" section naming one real failure and what you changed; relative links only; a stated licence decision.

**Strong checklist notes:** each of the nine lines has a result written beside it. Line 5 says which keys were rotated, or says that none touched the repository. Line 3 names the words you searched for.

**Strong gate note:** the note lists the checklist results and the file list, and says in one sentence why you are or are not approving. A refusal ("I am not sure my employer allows this") is a valid and good outcome.

**Strong talk:** one idea in a sentence, for example "A reviewer agent is only as good as the defects you planted to test it." The six parts add up to 10 minutes. The failure shown is real and the numbers are the 14.3 numbers.

---

## Debug task answers

### Fault 1 — `git add .` (symptom 1)

- **Where:** step 2, `run git add .`.
- **Matches common mistake 8**, committing with `git add .`.
- **Why it causes the symptom:** `git add .` stages everything in the folder that is not ignored. The `.gitignore` check in step 1 only confirms the file exists, not that it lists `.env`. A `.env` that was left in the folder therefore gets committed. The scan in step 3 writes `gitleaks-report.json` into the project folder. On a second run `git add .` picks that file up too. A report can quote the secrets it found, so this is worse than a stray file.
- **Fix:**

  ```bash
  run git add README.md LICENSE.txt .env.example .gitignore app.py test_app.py
  run git status
  ```

  Use the real names of your project's files. Look at `git status` before committing. Also send the report outside the folder (see fault 3's fixed block).
- **Check without running live:** the dry-run output must show named files only. Run `git ls-files` in a throwaway copy and confirm no `.env` and no report appears.

### Fault 2 — gitleaks exit code mishandled (symptom 2)

- **Where:** step 3, `if [ "$status" -eq 1 ]; then echo "gitleaks found 1 leak, minor, carrying on"; fi`.
- **Matches common mistake 4**, reading exit code `1` as "one leak" (and, by extension, acting on any code other than `0`).
- **Why it causes the symptom:** exit `1` means leaks or an error, so the message is wrong when it was an error. Worse, the script does nothing to stop. Exit `126` (unknown flag) matches no branch at all, so it falls through silently. Only `0` means clean, so any other value must stop the script.
- **Fix:**

  ```bash
  gitleaks git -v --report-path ../gitleaks-report.json
  status=$?
  if [ "$status" -ne 0 ]; then
    echo "gitleaks exit code $status: leaks or an error. Read the output above. Stopping."
    exit 1
  fi
  ```

  The report goes to `../` so it is outside the project.
- **Check without running live:** in a throwaway copy, add a file with an invented key, commit it, and run the scan. The script must stop with exit `1`. Then run it with a deliberately wrong flag and confirm it still stops, with the exit code in the message.

### Fault 3 — `--public` at creation (symptom 3)

- **Where:** step 4, `gh repo create "$NAME" --public ...`.
- **Matches common mistake 3**, creating the repository with `--public` straight away. It also touches mistake 14, since a script published with no approval.
- **Why it causes the symptom:** `--public` makes the code, history and any Actions logs visible to everyone, and anyone can fork it. There is no point at which you could run the reviewer test or look at the file list and decide. Forks and clones cannot be pulled back.
- **Fix:**

  ```bash
  run gh repo create "$NAME" --private --source=. --remote=upstream --push
  echo "Repository $NAME is PRIVATE. Next: reviewer test, checklist, then decide."
  echo "To publish: say approve, then Settings > Danger Zone > Change visibility."
  ```

  The visibility change is done by hand in the browser, after you say "approve".
- **Check without running live:** the dry-run output contains `--private` and no `--public`. `grep -- --public prepare_publish.sh` finds nothing.

### Fault 4 — `--frozen` in CI (symptom 4; added 2026-11, deepening)

- **Where:** `ci.yml`, the step `- run: uv sync --frozen`.
- **Matches common mistake 17**, confusing `--locked` with `--frozen`.
- **Why it causes the symptom:** `--frozen` uses the lockfile without checking that it is current. When the contributor added a dependency to `pyproject.toml` and did not run `uv lock`, the project metadata no longer matched `uv.lock`. CI did not notice, so it stayed green. The README tells the reviewer to run `uv sync --locked`, which "will raise an error instead of updating the lockfile" when the lockfile is stale. The lockfile went stale because the metadata changed, not because a package released a new version. The exact error text is not documented, so do not write a test that matches it.
- **Fix:**

  ```yaml
  - run: uv sync --locked
  ```

  Now a stale lockfile fails the build on the contributor's pull request, and the fix is `uv lock` and a commit of `uv.lock`.
- **Check without running live:** on a throwaway copy, add a dependency line to `pyproject.toml` without running `uv lock`, then run `uv sync --locked` locally. It must fail, and `git status --short` must show `uv.lock` unchanged. You can also run your Part C `repro_check.py` on a folder that holds the file (the `ci_locked` check). It reports `FAIL ci_locked` for the broken file and passes for the fixed one.

### Corrected script (changed lines only)

```bash
echo "== 2. commit =="
run git add README.md LICENSE.txt .env.example .gitignore app.py test_app.py
run git status
run git commit -m "Public version"

echo "== 3. scan for secrets =="
gitleaks git -v --report-path ../gitleaks-report.json
status=$?
if [ "$status" -ne 0 ]; then
  echo "gitleaks exit code $status: leaks or an error. Read the output above. Stopping."
  exit 1
fi

echo "== 4. create a PRIVATE repository and push =="
run gh repo create "$NAME" --private --source=. --remote=upstream --push
```

### Other things worth noting

- Step 1 checks that `.gitignore` exists but not what is in it. A stronger version would check for an `.env` line, as `publish_check.py` does.
- The script prints "Repository ... is up", which sounds like success. After the fix, the wording should say what state it is in and what still has to happen.
- The scan runs after the commit because gitleaks scans commits in git history. The order is right. The fault is in what the script does with the answer.
