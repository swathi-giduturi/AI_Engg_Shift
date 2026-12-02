# Lab 3 rubric: grade your own work

Grade after you finish the lab and before you read `solution.md`. Be strict. Count something only if your `RESULTS.md` holds the evidence. "I did it" with no evidence is a fail for that item.

Topic paths are under `lessons/03-claude-code/`.

## Must-have items

All twelve must pass. If one fails, fix it before you call the lab done.

| # | Item | Evidence to look for |
|---|---|---|
| M1 | The `shop` repository runs its tests, and the `.env` value is fake | A passing pytest line. `.env` in `.gitignore` |
| M2 | One change made by Explore, Plan, Code, Commit, with a check in the prompt and evidence shown | The command and its output. A diff you read. A commit you made (or, on the no-git route, the `diff -r` output you read) |
| M3 | Tool names in your table come from your own session | At least one tool per phase, written from your screen |
| M4 | `notes/internals.md` maps each step to a name from the 2.2 loop and lists three things the 2.2 loop lacks | The table and the list |
| M5 | `CLAUDE.md` is concrete, short, and holds only what Claude cannot read from the code | No vague lines. No layout or dependency lists. Under 200 lines |
| M6 | A before and after test with at least 5 runs per condition, graded by code, with failed runs counted separately | Counts such as "before x / 5, after y / 5, z failed". Model and version written down |
| M7 | A negative control ran in both conditions | A result for each |
| M8 | `.claude/settings.json` is valid strict JSON with allow rules for the agent's job and deny rules for `.env` and push | `python -m json.tool` passes. `/status` lists the file |
| M9 | A blocked action was shown blocked, and an allowed action was shown allowed | Quoted wording of the refusal. The rule and its file from `/permissions` |
| M10 | The wrapper makes the three checks, sets turn, budget and time limits, and exits non-zero with distinct codes for different failures | Stub runs in several modes with different exit codes |
| M11 | The wrapper writes `reports/latest.json` on success and a heartbeat line on every run, including failures | Files and lines present |
| M12 | A separate verifier compares the report with ground truth, re-runs the tests, alerts on a missing record, and was made to fail four ways | Four failing outputs in `RESULTS.md` |

## Quality items

Score each 0 (missing), 1 (partly) or 2 (clearly). Total out of 20.

| # | Item | 2 points when |
|---|---|---|
| Q1 | Counts, not claims | Every claim has a number, a model name, a version and a date |
| Q2 | Test hygiene | `before` and `after` differ only in `CLAUDE.md`. Auto memory off. Parent `CLAUDE.md` files checked. Your own `~/.claude/CLAUDE.md` noted |
| Q3 | Honest reading of failures | You opened a saved reply, and you can tell an error from a real zero |
| Q4 | The permission rules are narrow | No `Bash(git *)`. No wildcard before the subcommand. Each allow has a reason |
| Q5 | You checked the block was your rule | You told a permission refusal from a git "no remote" error |
| Q6 | Wrapper clarity | One exit path. Small functions. No repeated blocks |
| Q7 | Real keys recorded | You printed a real result and listed its top-level keys, and fixed the stub if they differed |
| Q8 | Verification beyond shape | You can say why a valid-shape report can still be wrong, and show it |
| Q9 | Scheduling honesty | You tested the chain on the stub, removed the cron entry, and recorded what did not work |
| Q10 | Written decision | The five-line route choice answers the five unattended-run questions |

Scoring guide: 17 to 20 strong. 13 to 16 good, fix the weakest items. Under 13 repeat the milestones you scored low.

## Gaps to look for

Look for these in your own work. Each heading lists common gaps from the five topics.

### Architecture

- Everything is in `CLAUDE.md`. A "never do this" rule that must hold is in prose, not in a deny rule or a hook. (3.3 and 3.4)
- The wrapper, the verifier and the schedule are one script. The verifier shares the run's code path, so it can share its mistakes.
- No ground truth that is independent of the model. The report is compared with itself.
- Success is decided by Claude's own summary, `OK`, or a "Succeeded" row. (3.5)
- Skipped runs are invisible. There is no record that every run writes, and nothing that alerts when it is missing. (3.5)
- The test repository sits inside a folder with another `CLAUDE.md`. (3.3)
- No answer to who signs off. A scripted run that writes or merges has no person between it and the result.
- Lab 4 will reuse this repository, but the layout is hard to read: tools, notes, runs and reports are mixed with source.

### Code

- The wrapper checks only the exit code, or only `structured_output`. (3.5 mistakes 1 and 2)
- `result` text is parsed with a regular expression instead of using the schema. (3.5 mistake 3)
- `data["subtype"]` or `data["structured_output"]` with no `.get` and no presence check.
- The stdout is parsed after, not before, the exit code is read, so a failed run's JSON is lost.
- One exit code for every failure. A caller cannot tell a timeout from bad output.
- A turn limit so tight that the final reply has no turn. (3.5 mistake 6)
- Stub and real result keys differ, and nobody checked. (3.5 section 3.5 note)
- `--allowedTools` treated as a restriction on which tools exist. (3.5 mistake 8)
- A permission rule with the wrong shape: `Write(...)` path rules, a leading single `/` thought to be absolute, `Bash(ls*)` style wildcards, a comment in the JSON. (3.4 mistakes 1 to 4)
- A narrow allow used to carve an exception out of a broad deny. (3.4 mistake 5)
- The verifier uses `python` from `PATH` instead of the environment you are testing.
- The before and after script counts a failed run as "the rule was ignored".

### Security

- A real key, token or personal value in any file: the script, the cron line, `RESULTS.md`, a saved reply or the notes. (README rules)
- The heartbeat or log records the key. It should record session id, exit code, subtype and cost only. (3.5 `resources.md` section 7)
- A transcript from `~/.claude/projects/` copied into the repository or shared.
- A Bash deny rule treated as a security boundary. You did not test the other form of the same command. (3.4 mistake 6)
- Block proven only by Claude saying no. No `/status` check, no `/permissions`, no scripted run. (3.4 mistake 13)
- `bypassPermissions` used. Or a broad allow added to stop the prompts. (3.4 section 7)
- `ANTHROPIC_API_KEY` left set by accident, so billing went somewhere you did not intend. (3.1 mistake 9)
- Running `claude -p` without `--bare` in a folder you do not trust. Hooks and servers load with no trust dialog. (3.5 section 3.8)
- A scheduled write job with no branch protection and no human approval. (3.5 mistake 19) Even if the lab did not set one up, did you name it?
- `.claude/settings.local.json`, `.env` or `runs/` not in `.gitignore`.

### Performance

- No limits, or limits you did not check. The budget flag can be passed by the cost of the last response. (3.5)
- Many runs where few would show the point. Cost was not tracked with `/usage`. (3.3 `resources.md` fact 49)
- One enormous session for unrelated tasks, instead of `/clear` between them. (3.1 mistake 6)
- Compacting when you should have cleared. Or compacting out of habit when the window was not full. (3.3 mistake 14)
- The test uses a long prompt or large files that add cost with no gain.
- A retry loop that repeats a run that hit a turn limit or a budget limit. It only repeats the cost. (3.5 `resources.md` section 7)
- A schedule set exactly on the hour, or a `/loop` used as a nightly job. (3.5 mistakes 16 and 18)
- Effort left at a high level for easy work. Or `max` used for everyday tasks. (3.1 mistake 15)
- The slow check (the tests) runs before the cheap checks (the record, the report) in the verifier.

## After grading

1. List your three lowest items.
2. For each, write one change you would make and re-test it.
3. Note anything you could not prove because you took the no-spend route. Mark it "not proven" in `RESULTS.md`.
