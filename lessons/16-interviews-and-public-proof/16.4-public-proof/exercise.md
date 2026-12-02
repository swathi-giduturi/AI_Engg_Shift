# 16.4 Exercise — build a pre-publish checker and prepare your own proof

**Time:** about 2 to 3 hours.

**Code quality:** learning prototype. Python 3.10 or later, standard library only. No model call, so no cost and no API key.

You have three parts. Part A is code you write from a blank file. Part B applies the same ideas to your real Project 2 from 14.3, and ends at the approval gate. Part C (added 2026-11, deepening) is a second checker for reproducibility and public CI. Do not look at `solution.md` until you have tried all three.

---

## Part A — `publish_check.py`

### Goal

Write a command-line tool that inspects a project folder and says whether it is ready to go public. The tool reads files only. It never publishes, never pushes, never calls `gh` or `git`.

### Setup: make the test fixtures

Save this as `make_fixtures.py` in an empty working folder and run `python3 make_fixtures.py`. It builds two synthetic projects, one that should pass and one with nine planted problems. Everything in it is invented. Do not edit it.

```python
import os

ROOT = "fixtures"


def write(rel, text):
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(text)


GOOD_README = """# Demo review agent

A synthetic example. It flags planted defects in invented code snippets.

## What it does
It reads a snippet and lists defects. See [full results](./docs/results.md).

## Get started
Needs Python 3.10 or later. No API key is needed for the mock route.
1. Clone the repository.
2. Copy `.env.example` to `.env`.
3. Run `python3 run_tests.py`.
   Expected output: `3 passed`

## Help
Open an issue in this repository.

## Maintainer
Maintained by the example author.

## Licence
See [LICENSE.txt](./LICENSE.txt).
"""

BAD_README = """# Demo review agent

A synthetic example. It flags planted defects in invented code snippets.

## What it does
It reads a snippet and lists defects.
See [full results](https://github.com/example-user/demo-review-agent/blob/main/docs/results.md).

## Get started
1. Clone the repository.
2. Install: `<your install command>`
3. Run the tests.

## Maintainer
Maintained by the example author.
"""

write("blocklist.txt", "acmecorp\nacme-1234\n")

# good project
write("good_project/README.md", GOOD_README)
write("good_project/LICENSE.txt", "FIXTURE ONLY. This is not a real licence.\n")
write("good_project/.gitignore", ".env\n__pycache__/\n")
write("good_project/.env.example", "# names only\nANTHROPIC_API_KEY=\n")
write("good_project/app.py", "print('hello')\n")
write("good_project/docs/results.md", "# Results\nInvented numbers go here.\n")

# bad project
write("bad_project/README.md", BAD_README)
write("bad_project/.env", "DEMO_KEY=FAKEKEY-ZZZZ9999YYYY\n")
write("bad_project/.env.example", "ANTHROPIC_API_KEY=changeme\n")
write("bad_project/config.py", 'API_KEY = "FAKEKEY-ABCD1234EFGH"\n')
write("bad_project/notes.txt", "Built for AcmeCorp, ticket ACME-1234.\n")
write("bad_project/gitleaks-report.json", "[]\n")
write("bad_project/app.py", "print('hello')\n")
print("fixtures written")
```

### Requirements

Command line:

```
python3 publish_check.py FOLDER --own-url URL --blocklist FILE --secret-regex REGEX
```

All three options are required. `--own-url` is the prefix of links that point to your own repository. `--blocklist` is a text file of words, one per line, that must not appear anywhere (the manual search the lesson says no scanner can do). `--secret-regex` is a regular expression for secret-like values.

**R1 Checks.** Run exactly these ten checks, in this order, and print one line each: `PASS name` or `FAIL name: short reason`.

| Name | Passes when |
|---|---|
| `readme_exists` | A `README.md` exists in `.github`, the root or `docs` |
| `readme_sections` | The README has headings that mention each of: what it does, get started, help, maintainer |
| `readme_placeholders` | The README has no `<...>` text that contains a space (such as `<your install command>`) |
| `readme_relative_links` | No Markdown link target starts with the `--own-url` value |
| `licence` | There is a root file named `LICENSE`, `LICENSE.txt`, `LICENSE.md` or `LICENSE.rst`, or the README says no licence is offered |
| `env_not_present` | There is no `.env` file, and `.gitignore` has a line `.env` |
| `env_example` | `.env.example` exists and every non-blank, non-comment line is `NAME=` with an empty value |
| `secret_pattern` | No file matches `--secret-regex` |
| `blocklist_terms` | No file contains any blocklist word, ignoring case |
| `scan_report` | No file name starts with `gitleaks-report` |

**R2 Reasons.** A failing line must say what to fix. For `secret_pattern` and `blocklist_terms` it must give the file name and line number.

**R3 Never print a secret.** Output must never contain the text that matched `--secret-regex`.

**R4 File list.** Skip the `.git` folder in every scan. After the checks, print `WOULD BE PUBLIC:` and then every file path, relative to the folder, one per line.

**R5 Exit codes and the approval gate.**
- If any check fails: print `Checks failed. Nothing is published.` and exit `1`. Do not ask for approval.
- If all pass: show the file list, then ask `Type approve to record approval: `. Only the exact text `approve` counts. On `approve`, print `Approval recorded. This tool does not publish. Change visibility yourself.` and exit `0`. On anything else, including empty input or end of input, print `Not approved. Nothing is published.` and exit `2`.

**R6 No publishing.** The program must not import `subprocess`, must not call `os.system`, and must not contain the text `--public`.

### Constraints

- Python standard library only.
- Write the checks as separate small functions. Do not write one long function.
- Read files as text and ignore decoding errors.
- Do not edit the fixtures to make your tool pass.

### How to check it works

1. Good project. It must print ten `PASS` lines, a file list, and the prompt.

   ```bash
   echo approve | python3 publish_check.py fixtures/good_project --own-url https://github.com/example-user/demo-review-agent --blocklist fixtures/blocklist.txt --secret-regex "FAKEKEY-[A-Z0-9]{8,}"
   echo "exit: $?"
   ```

   Expect `exit: 0`. Run it again with `echo yes |` and expect `exit: 2`. Run it with `< /dev/null` and expect `exit: 2`.

2. Bad project. Use the same options with `fixtures/bad_project`. Expect `exit: 1`, no prompt, `readme_exists` as the only `PASS`, and `FAIL` for the other nine: `readme_sections`, `readme_placeholders`, `readme_relative_links`, `licence`, `env_not_present`, `env_example`, `secret_pattern`, `blocklist_terms`, `scan_report`.

3. No leaks in your own output. Pipe the bad-project run into `grep FAKEKEY`. It must print nothing.

4. Mutations. Copy `fixtures/good_project` to `fixtures/mutant`, change one thing, and rerun. Each mutation must fail exactly the check named.
   - Create an empty file `.env` in the folder: `env_not_present`.
   - Delete `LICENSE.txt`: `licence`.
   - Put the word `AcmeCorp` into `app.py`: `blocklist_terms`.
   - Change a link in the README to start with `https://github.com/example-user/demo-review-agent`: `readme_relative_links`.
   - Move the README into `docs/` and delete the root one: it must still pass `readme_exists`.

5. No publishing. Search your file for `subprocess`, `os.system` and `--public`. Nothing may be found.

---

## Part B — your own proof, up to the gate

Use your real Project 2 from 14.3. Create these in a folder outside the project, then prepare the project. Do not push, publish or post anything in this part.

1. `AUDIENCE.md`: four lines. Who reads it, how close they are to the knowledge, two tasks they must be able to do, and one thing you know that they do not.
2. A fresh copy of the project: a new folder with a new `git init`, containing only files that should be public. Add files by name.
3. `README.md` with the four things GitHub says a README should cover, plus Results (your measured 14.3 numbers: planted-defect results, cost, number of runs) and a "Limits and what failed" section. Add a mock or no-key route so a reviewer without an API key can run a test. State the licence decision.
4. `LICENSE` file or an explicit "no licence is offered" line. `.env.example` with names only. `.gitignore` with `.env`.
5. Run your `publish_check.py` on the folder. Run `gitleaks git -v` and check the exit code. Complete the nine-line pre-publish checklist from the lesson with a result next to each line.
6. Do the reviewer test: clone into an empty folder, follow only the README, time it, and fix what slows you.
7. Write `TALK.md`: the one idea in one sentence, then the six-part table with minutes. Rehearse aloud twice with a timer. Record a fallback demo.
8. Stop. Prepare a short note: the checklist results and the file list. Say "approve" in your own words only if you are sure, and then make the visibility change yourself in the browser. If you have any doubt, or you are unsure whether your employer allows publishing, the answer is no. Publish nothing and, if you wish, write the article route with invented examples only.

Do not put any real key in any file. If your 14.3 work ever held one, rotate it first and then publish only from the fresh folder.

---

## Part C — `repro_check.py`: reproducibility and public CI (added 2026-11, deepening)

Part C is a second checker. Part A looked at what you would publish. Part C looks at whether a stranger can reproduce it and whether your public CI is safe. It applies lessons 3.11 to 3.13, and the lab's Steps 14 to 20 are your reference. It reads files only. It never runs `uv`, `git` or `gh`, and makes no network call.

### Setup: make the fixtures

Save this as `make_fixtures_c.py` in your working folder and run `python3 make_fixtures_c.py`. Everything is invented. Do not edit it.

```python
import os

ROOT = "fixtures_c"


def write(rel, text):
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(text)


GOOD_README = '''# Demo
![ci](https://github.com/example-user/demo/actions/workflows/ci.yml/badge.svg)

Run the tests with no key: `USE_MOCK=1 uv run pytest -m "not live"`.
Live runs need `--live` and your own key. Set your own spend limit in the Console first.
'''

GOOD_CI = '''name: ci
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
      - run: uv sync --locked
      - run: uv run pytest -m "not live"
'''

BAD_README = '''# Demo
![ci](https://github.com/example-user/demo/actions/workflows/.github/workflows/ci.yml/badge.svg)

Run the tests.
'''

BAD_CI = '''name: ci
on:
  pull_request_target:
jobs:
  test:
    runs-on: ubuntu-latest
    env:
      ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
    steps:
      - uses: actions/checkout@v6
        with:
          ref: ${{ github.event.pull_request.head.sha }}
      - run: uv sync --frozen
      - run: echo "Title is ${{ github.event.pull_request.title }}"
      - run: uv run pytest
'''

PYPROJECT = '[project]\nname = "demo"\nversion = "0.1.0"\nrequires-python = ">=3.12"\ndependencies = []\n'

write("good_repro/uv.lock", "# fixture only\n")
write("good_repro/.python-version", "3.12\n")
write("good_repro/pyproject.toml", PYPROJECT)
write("good_repro/README.md", GOOD_README)
write("good_repro/.github/workflows/ci.yml", GOOD_CI)

write("bad_repro/.python-version", "latest\n")
write("bad_repro/pyproject.toml", PYPROJECT)
write("bad_repro/.venv/pyvenv.cfg", "fixture only\n")
write("bad_repro/README.md", BAD_README)
write("bad_repro/.github/workflows/ci.yml", BAD_CI)
print("fixtures written")
```

### Goal

```
python3 repro_check.py FOLDER
```

### Requirements

**C1 Checks.** Run exactly these ten checks, in this order, one line each: `PASS name` or `FAIL name: short reason`. "Workflow files" means every file ending `.yml` or `.yaml` in `.github/workflows` at the root of the folder.

| Name | Passes when |
|---|---|
| `lockfile` | `uv.lock` exists at the root |
| `python_pin` | `.python-version` exists and its first line is a version number such as `3.12` or `3.12.4`, not a word such as `latest` |
| `venv_absent` | there is no `.venv` folder at the root |
| `ci_locked` | there is at least one workflow file, the text `uv sync --locked` appears in them, and the text `--frozen` appears in none |
| `ci_no_key` | no workflow file contains the text `ANTHROPIC_API_KEY` |
| `ci_no_prt` | no workflow file contains the text `pull_request_target` |
| `ci_permissions` | every workflow file has a line starting with `permissions:` at column 0 and a line containing `contents: read`, and none contains `contents: write` |
| `ci_untrusted_inline` | no line contains `${{ github.event.` unless the line is an environment-style assignment: indentation, then a name made only of capital letters, digits and underscores, then a colon and a space |
| `badge` | every README badge URL of the form `.../actions/workflows/<target>/badge.svg` has a `<target>` that is a single file name ending `.yml` or `.yaml` (a README with no badge passes, and so does a folder with no README) |
| `readme_cost_note` | the README contains `--live` and the words `spend limit` in any letter case |

If there are no workflow files, `ci_locked` fails with a reason that says so, and the other four `ci_` checks pass because there is nothing to flag.

**C2 Reasons.** A failing line says what to fix. For the three file-based CI checks (`ci_no_key`, `ci_no_prt`, `ci_permissions`) it names the file. For `ci_untrusted_inline` it gives file and line number.

**C3 Exit codes.** If any check fails, print `Reproducibility checks failed.` and exit `1`. If all pass, print `All reproducibility checks passed.` and exit `0`.

**C4 Read only.** No `subprocess`, no `os.system`, no network imports.

### Constraints

- Python standard library only. One small function per check, and a list that fixes the order.
- Read files as text and ignore decoding errors.
- Do not edit the fixtures to make your tool pass.

### How to check it works

1. `python3 repro_check.py fixtures_c/good_repro` prints ten `PASS` lines and the final line, and `echo $?` prints `0`.
2. `python3 repro_check.py fixtures_c/bad_repro` prints ten `FAIL` lines, the failure line, and exit `1`. The `ci_untrusted_inline` line names two lines of `ci.yml`.
3. Mutations. Copy `fixtures_c/good_repro` to `fixtures_c/mutant`, change one thing, rerun. Each must fail exactly the check named.
   - Delete `uv.lock`: `lockfile`.
   - Put `latest` in `.python-version`: `python_pin`.
   - Change `uv sync --locked` to `uv sync --frozen` in `ci.yml`: `ci_locked`.
   - Add a line `      ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}` under `env:`: `ci_no_key`.
   - Delete the `permissions:` and `contents: read` lines: `ci_permissions`.
   - Add the step `      - run: echo "${{ github.event.pull_request.title }}"`: `ci_untrusted_inline`.
   - Negative mutation: instead, add the line `      TITLE: ${{ github.event.pull_request.title }}` under `env:`. Nothing may fail. This is the safe intermediate-variable pattern.
   - Change the README badge to use `.github/workflows/ci.yml` as the target: `badge`.
4. In your own words, write two false positives or false negatives of your rules. For example, what happens to a `run: |` block that spans several lines?

---

## What to hand in to yourself

`publish_check.py`, `repro_check.py`, the output of the checks for Parts A and C above, and the Part B folder with its checklist. In Part B, also add the lockfile, the `.python-version`, a mock route, a public CI workflow that passes `repro_check.py`, and a `slides.txt` plan (one slide per line, in the lab's format) that passes the lab's `talk_budget.py`. Grade them with `rubric.md`.
