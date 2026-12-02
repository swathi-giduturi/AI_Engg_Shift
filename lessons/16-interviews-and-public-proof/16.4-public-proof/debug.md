# 16.4 Debug task — a publish script that looks fine

**Read this first.** Do not run this script live. It defaults to a dry run, which prints the commands that would run and runs none of them. Leave `DRY_RUN` at its default. Your job is to find the faults by reading the code against the symptoms. There are 4 faults: three in the script and one in the CI file added below (added 2026-11, deepening). This file gives no answers.

The script is a learning prototype. A teammate wrote it to take a project folder to GitHub, and it has already been used once by someone else, live.

## The code

Save as `prepare_publish.sh`. It is meant to be run from inside the project folder, which already has its own fresh `git init`.

```bash
#!/usr/bin/env bash
# prepare_publish.sh - take this project folder to GitHub.
# Usage: DRY_RUN=1 ./prepare_publish.sh my-project
set -u
DRY_RUN="${DRY_RUN:-1}"
NAME="${1:?usage: prepare_publish.sh repo-name}"

run() {
  if [ "$DRY_RUN" = "1" ]; then
    echo "[dry-run] $*"
  else
    "$@"
  fi
}

echo "== 1. required files =="
for f in README.md .env.example .gitignore; do
  [ -f "$f" ] || { echo "missing $f"; exit 1; }
done
[ -f LICENSE.txt ] || echo "note: no LICENSE.txt, make sure README says so"

echo "== 2. commit =="
run git add .
run git commit -m "Public version"

echo "== 3. scan for secrets =="
gitleaks git -v --report-path gitleaks-report.json
status=$?
if [ "$status" -eq 1 ]; then
  echo "gitleaks found 1 leak, minor, carrying on"
fi

echo "== 4. create the repository and push =="
run gh repo create "$NAME" --public --source=. --remote=upstream --push

echo "== 5. done =="
echo "Repository $NAME is up. Next: run the reviewer test."
```

### The CI file (added 2026-11, deepening)

The repository the script publishes also has this workflow, saved as `.github/workflows/ci.yml`. The README tells reviewers to run `uv sync --locked` and then `USE_MOCK=1 uv run pytest -m "not live"`.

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
      # uv install step goes here
      - run: uv sync --frozen
      - run: uv run pytest -m "not live"
```

## Symptoms

Report what you see. Each symptom has a different cause.

1. **A teammate ran the script live on a project that had a leftover `.env` file and ran it a second time after a scan. A reviewer then cloned the repository and found `.env` and `gitleaks-report.json` in the clone.** The teammate says they never chose to share either file.

2. **On a project where the scan printed findings and also on one where the scan printed an "unknown flag" style error, the script still reached step 4 and carried on to the end, printing "Repository ... is up".** The message about leaks is also wrong in one of the two cases.

3. **The teammate says the first moment anyone outside could see the work was before they had a chance to follow the README on a clean machine. They wanted to run the reviewer test first, and they also wanted to look at the file list and say yes or no. There was no point at which either could happen.**

4. **A contributor added a dependency to `pyproject.toml` and forgot to run `uv lock`. The CI badge stayed green. A reviewer who followed the README and ran `uv sync --locked` on that commit got an error.** Nothing else in the workflow looks wrong, and no secret is involved.

## Your task

1. For each symptom, find the line or lines in the script or the CI file that cause it.
2. Say which common mistake from the lesson each one matches.
3. Write the corrected line or lines.
4. Say how you would check that your fix works without running anything live.

When you are done, compare with `solution.md`.
