# 13.5 Debug task — a weekly migration job that looks fine

**The situation.** A teammate wrote this workflow to migrate callers of `old_http.get` to `new_http.get_json` in `src/`, every Monday morning, and to open a pull request. It looks reasonable and the YAML is valid. Four faults are planted in it (the fourth was added 2026-11, deepening). One of them takes more than one line to fix.

**Your job:** find all four faults, say which symptom each one explains, and write the fix. Do not run it against a real repository. Read it.

**Time:** about 30 minutes.

**Cost:** free. Nothing here calls a model.

Do not read `solution.md` until you have written down your own four answers.

---

## The workflow

Saved as `.github/workflows/weekly-migration.yml`, on a feature branch, then merged to the default branch.

```yaml
name: Weekly migration
on:
  schedule:
    - cron: "@weekly"
  workflow_dispatch:
jobs:
  migrate:
    runs-on: ubuntu-latest
    permissions:
      contents: write
      pull-requests: write
      id-token: write
    steps:
      - uses: actions/checkout@v6
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: |
            In src/, replace every call of the form json.loads(old_http.get(url))
            with new_http.get_json(url), and fix the imports. Do not change
            behaviour. Do not edit tests. The tests must still pass.
          claude_args: |
            --permission-mode acceptEdits
            --allowedTools "Read,Edit"
      - name: Open a pull request for a person to review
        uses: peter-evans/create-pull-request@v8
        with:
          branch: claude/migrate-http
          branch-suffix: timestamp
          commit-message: "refactor: migrate to new_http.get_json"
          title: "Migrate to new_http (automated, needs human review)"
          body: "Made by a Claude Code job. Review before merging."
```

The project's test command is `python -m unittest discover -s tests -t .`. The repository has a secret named `ANTHROPIC_API_KEY`, and Actions is allowed to create pull requests.

---

## Symptoms

Report these as they were written up by the team. Each fault explains at least one of them.

1. **"The Monday run never happens."** The team waited three Mondays. The Actions tab shows no scheduled runs. Pressing "Run workflow" by hand does work, and it does make a pull request.

2. **"A pull request arrived with a green run, and two tests fail on my machine."** The run log was green all the way. A reviewer checked the branch out, ran the project's test command and saw failures in `tests/test_orders.py`. The pull request shows no checks at all. The pull request body says nothing about tests, and the prompt says the tests must still pass.

3. **"It cost more than we expected, and nothing stopped it."** A colleague pressed "Run workflow" twice within a minute. Both runs went at the same time, and one was still inside the Claude step more than an hour later. The usage page showed more spend than for the earlier runs. Nobody had set any limit that would have ended it.

4. **"There is a pile of pull requests."** (Added 2026-11, deepening.) The team ran the job by hand once a week for a month, after merging nothing in between. The repository now has four open pull requests with the same title, each on a branch whose name ends differently. Reviewers say each one repeats most of the last. When one is merged, its branch stays in the branch list.

---

## What to produce

For each of the four faults write:

- the line or lines at fault,
- which symptom it explains and why,
- the corrected lines.

Then answer: **would fixing fault 2 alone have caught the problem in symptom 2 before a person saw the pull request? Why?**

---

## Hints, only if you are stuck for more than 10 minutes

- Read the cron line against the lesson's list of facts about `schedule`.
- Draw the four parts of the job in order, then tick which ones the file has.
- List the four limits (turns, spend, time, overlap), then look for each in the file.
- Read each input of the pull request step against the lesson's table of what happens on a rerun.
