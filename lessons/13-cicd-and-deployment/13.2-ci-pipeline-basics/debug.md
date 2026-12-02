Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `bad-ci.yml` and the check script in `solution.md`.

# 13.2 Debug task — a pipeline that looks fine

A colleague set up CI for a small Python project and says it is finished. The workflow file looks tidy. It has **4 planted faults** (the fourth was added 2026-11, deepening). Each one matches a common mistake from `lesson.md` section 8.

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 30 minutes.

**Cost:** none for the offline route. The optional GitHub proof costs at most a few cents and needs your approval before anything is pushed or changed on GitHub.

All data is synthetic. The key-looking text in the file is fake.

---

## The code

Save this as `.github/workflows/bad-ci.yml` in any practice repository (a copy of your lab or exercise project is fine). Its repository has a `requirements.txt` and tests that run with `pytest`. One of those tests, `test_discount_never_negative`, is known to fail at the moment.

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    paths:
      - 'src/**'
      - 'tests/**'

jobs:
  test:
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v6
      - name: Set up Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.12'
          cache: 'pip'
      - name: Install dependencies
        run: |
          python -m pip install --upgrade pip
          pip install -r requirements.txt
      - name: Test with pytest
        continue-on-error: true
        env:
          ANTHROPIC_API_KEY: sk-ant-FAKE-0000-not-a-real-key
        run: |
          pip install pytest pytest-cov
          pytest
```

---

## The symptoms

These are written as reports from the team. They describe what was seen, not the cause.

**Symptom 1.** "The known failing test is still failing, I can see `1 failed` in the log of the pytest step. But the run, the job and the check are all green. Nobody notices a broken change until a person happens to read the log."

**Symptom 2.** "Branch protection on `main` requires the check `test`. A pull request that breaks the build shows `test` as skipped, and the merge button works. The check only ever runs after the merge, once the change has landed on `main`."

**Symptom 3.** "During review someone searched the repository and found a string that looks like an API key in a workflow file. It is also in older commits. The team is not sure whether the real key was ever there."

**Symptom 4 (added 2026-11, deepening).** "Branch protection requires the check `test`. A pull request that edits only `README.md` shows the required check as not reported, with the text 'Waiting for status to be reported.' It can never merge, and no run for it appears in the Actions tab. Pull requests that touch `src/` do start a run."

---

## Your task

1. For each symptom, write one sentence naming the cause and the line responsible. Do this before you change anything.
2. Fix the four faults. Change as little as you can. The workflow must still run the tests on every push to `main` and on every pull request (every pull request, whichever files it touches), and must still pass the key-free tests.
3. Prove each fix (see "Offline proof" below).
4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. For the third symptom, write two sentences on what should be done about the value that was in the file, beyond editing the file. (The lesson gives the answer.)

### Offline proof

A checker script exists, but its labels and patterns would name each fault, so it is not printed here. It is in `solution.md`, under "Offline proof script `debug_check.py`". Use it only as your last step, after you have written your own four fixes and your own notes. It prints one `PASS` or `FAIL` line per check and the line `N of 6 checks passed`. Before your fixes it should not show 6 of 6, and after them it should.

If you want proof without opening `solution.md`, read your fixed file against each symptom, one at a time, and say aloud what the runner would now do for it.

### Optional proof on GitHub (needs your approval)

Pushing and changing branch protection leave your machine. Approve each first, or skip this.

With the fixed file pushed, open a pull request that keeps the known failing test. The check `test` must turn red, and with the check required, the merge must be blocked. Then fix the test and see it go green.

Then compare your work with `solution.md`.
