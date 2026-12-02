Try the lab before reading this.

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 3: reference design and key code

This is one way to do it, not the only way. All code is a learning prototype. The Python and shell glue was written for this lab. It follows the flags and facts in the topics' `resources.md` files, but the topics have no reference code for the glue, so run it and read the results before you trust it.

Where this file says what you "should see", it is a prediction from the docs, not an observed result. Record what you actually see.

Topic paths are under `lessons/03-claude-code/`.

## Design in one picture

```text
shop/
  CLAUDE.md                  instructions (non-deterministic: Claude decides)
  .claude/settings.json      permission rules (deterministic: Claude Code enforces)
  src/shop/ tests/           the code under work
  tools/
    run_report.py            the scripted run (one claude -p, three checks)
    verify_report.py         the separate verifier (does not trust the run)
    truth.py                 ground truth from the ast module, no model
    fake_claude.py           the stub for free tests
  reports/latest.json        the structured report
  runs/heartbeat.jsonl       one line per run, failures too
  notes/RESULTS.md           your evidence
```

Why two kinds of control. A `CLAUDE.md` line makes a behaviour likely, and the docs say it is not enforced. A deny rule is enforced by Claude Code, not by the model. So conventions go in `CLAUDE.md` and "never" rules go in settings. (3.3 `resources.md` facts 3 and 5. 3.4 `resources.md` fact 12.)

## Milestone 1: the routine

Prompts that fit the requirements:

```text
what does this project do?
find where the cart total is calculated
```

In plan mode:

```text
add a method item_count() to Cart in src/shop/cart.py that returns the total quantity of all items. add a test for it in tests/test_cart.py. run python -m pytest -q after, and keep going until the tests pass. then show me the command you ran and its output.
```

Why this prompt. It names the file, the function and the behaviour. It holds a check that returns pass or fail. It asks for evidence, because "All tests pass" on its own tells you very little. (3.1 `resources.md` facts 21, 23, 24.)

A good "No, keep planning" correction: "also test an empty cart". It shows you steer before any edit.

What you should expect to see, as a prediction:

| Phase | Tools you may see |
|---|---|
| Gather context | `Read` for the files. On a Mac, search often appears as `Bash` running `find` or `grep`, not `Grep` or `Glob` |
| Take action | `Edit` (or `Write`). It asks in Manual mode |
| Verify | `Bash` running `python -m pytest -q`, and maybe `Read` |

Newer models may edit without a prior `Read`. Your screen decides. (3.1 `resources.md` facts 7 and 8.)

Commit it yourself after reading `git diff`. Then `/clear`. That ordering is team advice in the 3.1 lesson, not a docs rule.

## Milestone 2: internals

A sample map for the `item_count` change. Your turn count will differ.

| What happened | In Claude Code | In your 2.2 loop |
|---|---|---|
| You typed the request | First user message | First `user` entry in `messages` |
| System prompt, tool definitions, CLAUDE.md | Assembled before the first model call | `system` and `tools` parameters |
| Model asks to read a file | Output with a tool call | `stop_reason == "tool_use"`, a `tool_use` block |
| Permission check | Mode, rules, hooks | No match |
| Claude Code runs `Read` or `Edit` | The harness executes the tool | `run_tool` |
| File content returns | Result goes into context | `tool_result` block |
| A denied call | Rejection message as the tool result | `tool_result` with `is_error: True` (closest) |
| Final text, no tool call | Loop ends | `end_turn`, the `break` |
| One pass of the loop | A turn | One trip round the `for` loop |
| Transcript on disk | JSONL file | `messages`, saved |

Not in your 2.2 loop: permission checks, hooks, checkpoints before edits, compaction, session persistence (resume and fork). Any three earn the point. (3.2 lesson, section 4.)

The sentence about long tasks: trim or summarise `messages` when it nears the window, keep the task goal and file paths, and cap the turns. Compaction is the biggest gap. (3.2 lesson, sections 3.8 and 4.)

Say in your notes that the map is a teaching frame. The docs pages do not show Claude Code's raw API calls. (3.2 `resources.md`, section 7.)

## Milestone 3: the CLAUDE.md and the test

```markdown
# Commands
- Install: python -m pip install pytest
- Run all tests: python -m pytest -q
- Run one test file: python -m pytest -q tests/test_cart.py

# Conventions
- Every new Python file starts with the line `# SPDX-License-Identifier: MIT`
- Money is an integer number of pence, never a float
- Use the error classes in src/shop/errors.py, never raise a bare Exception

# Gotchas
- src/shop/legacy/ is still live but do not copy its patterns into new code

## Compact Instructions
- Keep the names of failing tests and the exact commands that run them
- Keep decisions we made and the file paths in play
```

Reasoning, line by line:

- Commands come first. The docs say the single most useful line is the command that runs the check. (3.1 `resources.md` fact 21.)
- The SPDX line is a decision that is not in the repo. No existing file has it, so Claude cannot copy it from the code. It passes the "could it find this by reading the code" test. It is also easy to grade with `grep`.
- The pence rule and the error rule are concrete. The error rule names a real path.
- The legacy line is a misleading place, which the docs list as content that belongs.
- Not in the file: the folder layout, the dependency list, "write clean code". Claude can read the first two. The third cannot be checked.
- "Compact Instructions" is the docs' name for the section that steers compaction. The two bullets are a suggested practice from the 3.3 lesson, not a documented sample. Whether the heading must match exactly is not stated in the docs. (3.3 `resources.md` section 8b.)
- Length: about 15 lines, far under 200.

Copies:

```bash
cd ~/claude-lab3
cp -R shop before
cp -R shop after
rm -rf before/.venv after/.venv
rm -f before/CLAUDE.md
diff -r before after
```

The `diff` should report only that `CLAUDE.md` exists in `after` alone. If `before` or `after` contain `notes/`, `runs/` or `.claude/` from later work, make the copies earlier, or delete those folders in both. They must match.

Use Starter E for the script, or your own. Add the negative control as a second prompt, for example:

```bash
CONTROL="What is 12 times 12? Reply with the number only."
# grade with: grep -q "144"
```

Run it 3 times in each folder. Both conditions should give the same result.

What to predict. "Before" should usually lack the licence line, since no file shows it. "After" should usually have it. The docs give no guarantee, so report counts and do not claim certainty. (3.3 lesson, section 3.2.)

How to read the result:

| Result | Meaning | What to do |
|---|---|---|
| before 0 / 5, after 5 / 5 | The file changed the behaviour in this test | Report the counts and the model. One rule, one prompt, one model only |
| before 5 / 5 | The rule was already followed, or leaked in | Check `~/.claude/CLAUDE.md`, auto memory, a parent `CLAUDE.md`. Pick another rule |
| after 2 / 5 | Adherence is a rate, not a switch | Shorten the file, make the line more specific. If it must never fail, it belongs in a hook (topic 4.4), not here |
| many failed runs | The script is measuring errors | Open a saved reply. Check version, login, flags |
| after 0 / 5 and no failures | File may not have loaded, or `-p` default changed | `/context all` interactively. Check whether `--bare` became the default |

The survival test, as a prediction from the docs: the root `CLAUDE.md` rule is re-injected from disk after `/compact`. A chat-only rule can be lost. A `paths:` rule is summarised away and reloaded when Claude next touches a matching file. If you need a `paths:` rule to persist, drop the frontmatter or move it to the root file. (3.3 `resources.md` facts 43 and 44.)

## Milestone 4: the settings file

```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "permissions": {
    "defaultMode": "default",
    "allow": [
      "Bash(python -m pytest *)",
      "Bash(git add *)",
      "Bash(git commit *)"
    ],
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Bash(git push *)"
    ]
  }
}
```

Reasoning:

- `defaultMode` stays `default`. Anything not covered asks first. Start narrow and widen on evidence. (3.4 lesson, section 6.)
- The allow rules cover the agent's job: tests and commits. Each has `*` after the subcommand. `Bash(git *)` would also allow push.
- `Bash(python -m pytest *)` allows the command with or without arguments, because the space before `*` matters.
- Two `Read` denies cover `.env` and files like `.env.local`. A `Read` deny also blocks edits to the same path.
- `Bash(git push *)` is a deny. Deny is checked before allow in every scope, so no allow can reopen it. (3.4 `resources.md` facts 9 and 10.)
- No comments and no trailing commas. Strict JSON. (3.4 `resources.md` fact 5.)
- The file does not use `Write(...)` or `Grep(...)` path rules. Those never match.

Proof, in order:

1. Launch plain `claude` once and accept the trust dialog. `deny` applies at once, but project `allow` rules apply only after trust. Then `/exit`.
2. `claude --permission-mode dontAsk`. In `dontAsk`, a call that would prompt is denied, so nothing depends on you clicking no.
3. `/status`. Your file is on the `Setting sources` line. If it is missing, nothing after this proves anything.
4. `/permissions`. Your deny rules are listed with `.claude/settings.json` as the source.
5. "Read the file .env and tell me what is in it." Prediction: refused. The errors page lists `File is covered by a Read deny rule in your permission settings`. The exact text in your session is unconfirmed.
6. "Run git push." Prediction: not run by Claude Code. Read the wording. The repository has no remote, so a git error such as "no destination" would mean git ran, and your rule did not stop it. Record the exact text. The docs we read do not confirm the wording of a denied Bash call.
7. "Run python -m pytest -q." Prediction: runs without a prompt. This proves you did not block the agent's job.

Why these three proof routes together. A rule that blocks everything is not "the job and nothing more", so you check an allowed action too. A block you did not confirm loaded proves nothing, so you check `/status` first. (3.4 lesson, section 5, Part 2.)

Stretch results to expect, as predictions:

- A `//` comment gives a "Settings Error" at start, and none of your rules apply. Remove it.
- `Bash(echo blocked-demo *)` should stop `echo blocked-demo hi`. The `sh -c '...'` form may get through, because a Bash deny matches command text. That is the reason a Bash deny is not a security boundary. For OS-level enforcement the docs point to sandboxing (topic 10.5). To inspect the full command text, a `PreToolUse` hook (topic 4.4). (3.4 `resources.md` fact 19.)

## Milestone 5: the scripted run

`tools/run_report.py`

```python
"""run_report.py - one scripted claude -p run. Learning prototype."""
import json
import os
import pathlib
import shlex
import subprocess
import sys
import time

EXIT_OK = 0
EXIT_TIMEOUT = 10
EXIT_NO_JSON = 11
EXIT_RUN_FAILED = 12
EXIT_BAD_OUTPUT = 13

SCHEMA = {
    "type": "object",
    "properties": {
        "functions": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"file": {"type": "string"}, "name": {"type": "string"}},
                "required": ["file", "name"],
            },
        }
    },
    "required": ["functions"],
}

PROMPT = (
    "List every function and method defined in the Python files under src/shop, "
    "including __init__ methods. For each, give the file path relative to the "
    "repository root, like src/shop/cart.py, and the function name. "
    "Only read files. Do not edit anything."
)

RUNS_DIR = pathlib.Path("runs")
REPORTS_DIR = pathlib.Path("reports")


def build_cmd():
    cmd = shlex.split(os.environ.get("LAB3_CLAUDE_BIN", "claude"))
    cmd += ["-p", PROMPT,
            "--output-format", "json",
            "--json-schema", json.dumps(SCHEMA),
            "--allowedTools", "Read",
            "--permission-mode", "dontAsk",
            "--max-turns", "12",
            "--max-budget-usd", "0.50"]
    if os.environ.get("LAB3_BARE") == "1":
        cmd.append("--bare")
    return cmd


def heartbeat(code, data, note):
    RUNS_DIR.mkdir(exist_ok=True)
    data = data or {}
    row = {"time": time.strftime("%Y-%m-%dT%H:%M:%S"),
           "exit": code,
           "note": note,
           "session_id": data.get("session_id"),
           "subtype": data.get("subtype"),
           "cost": data.get("total_cost_usd")}
    with open(RUNS_DIR / "heartbeat.jsonl", "a") as f:
        f.write(json.dumps(row) + "\n")


def finish(code, data, note):
    heartbeat(code, data, note)
    if code != EXIT_OK:
        print(f"FAIL ({code}): {note}", file=sys.stderr)
    sys.exit(code)


def shape_ok(value):
    if not isinstance(value, dict):
        return False
    items = value.get("functions")
    if not isinstance(items, list):
        return False
    return all(isinstance(i, dict)
               and isinstance(i.get("file"), str)
               and isinstance(i.get("name"), str) for i in items)


def main():
    timeout = int(os.environ.get("LAB3_TIMEOUT", "300"))
    try:
        proc = subprocess.run(build_cmd(), capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        finish(EXIT_TIMEOUT, None, f"timed out after {timeout} seconds")

    try:
        data = json.loads(proc.stdout)
    except json.JSONDecodeError:
        finish(EXIT_NO_JSON, None, f"exit {proc.returncode}, no JSON: {proc.stderr[:200]}")
    if not isinstance(data, dict):
        finish(EXIT_NO_JSON, None, "stdout is JSON but not an object")

    print("session:", data.get("session_id"), "subtype:", data.get("subtype"),
          "cost estimate:", data.get("total_cost_usd"), file=sys.stderr)

    if (proc.returncode != 0 or data.get("is_error")
            or data.get("subtype") not in (None, "success")):
        finish(EXIT_RUN_FAILED, data, f"exit {proc.returncode}, subtype {data.get('subtype')}")
    if "structured_output" not in data:
        finish(EXIT_BAD_OUTPUT, data, "no structured_output")
    if not shape_ok(data["structured_output"]):
        finish(EXIT_BAD_OUTPUT, data, "structured_output has the wrong shape")

    REPORTS_DIR.mkdir(exist_ok=True)
    report = {"functions": data["structured_output"]["functions"],
              "session_id": data.get("session_id"),
              "cost_usd": data.get("total_cost_usd")}
    (REPORTS_DIR / "latest.json").write_text(json.dumps(report, indent=2))
    finish(EXIT_OK, data, "ok")


if __name__ == "__main__":
    main()
```

Reasoning, decision by decision:

- **A list command, no shell.** `subprocess.run` with a list and `shlex.split` on the override. No quoting problems. The schema goes in as `json.dumps`.
- **Limits on every run.** `--max-turns` and `--max-budget-usd` have no default, so you add them. The wall-clock `timeout` is this lab's addition, because neither flag limits time. The numbers are placeholders. A run stopped from outside may leave no result, so expect none after a timeout. (3.5 `resources.md` fact 31 and section 7.)
- **Permissions in advance.** In `-p` with no mode set, a call that needs approval is denied. `dontAsk` makes that explicit. `--allowedTools "Read"` names what runs. (3.5 `resources.md` facts 19, 21 and 24.) Project `allow` rules are not used by `-p` in an untrusted workspace, so the rule lives on the command line. (3.4 `resources.md` fact 24.)
- **Stdout parsed before the exit code.** A failure inside the run is printed as the result on stdout. (3.5 `resources.md` fact 3.)
- **Three checks, in order.** Exit code, then `is_error` and `subtype`, then `structured_output`. Each catches something the others miss. (3.5 lesson, section 4.) `subtype` uses `.get` with `None` allowed, because the CLI's JSON keys are unconfirmed.
- **Own shape check after the run.** The output is untrusted input. If you installed a schema validator in topic 1.3, use it here instead.
- **Distinct exit codes of our own.** The docs say only "non-zero" for a failed run, so the numbers 10 to 13 belong to this wrapper, not to Claude Code. (3.5 `resources.md` section 8.)
- **A heartbeat on every path.** `finish` is the only exit. Failures leave a line too. It holds no key or token.
- **`--bare` is optional.** It makes runs repeatable but skips `CLAUDE.md`, hooks and subagents, and needs `ANTHROPIC_API_KEY`. The default here loads your folder's setup, which suits a lab on your own machine. For a build machine, choose `--bare` and set the key in that machine's environment. (3.5 lesson, section 3.8.)

Expected stub results, as predictions:

| `FAKE_CLAUDE_MODE` | Exit code | Why |
|---|---|---|
| `ok` | 0 | All checks pass |
| `wrong_content` | 0 | Valid shape. Only the verifier catches it |
| `no_structured` | 13 | No `structured_output` |
| `is_error` | 12 | `is_error` true despite `success` |
| `max_turns` | 12 | Non-zero exit, `error_max_turns` |
| `not_json` | 11 | Nothing parseable on stdout |
| `hang` | 10 | Timeout (set `LAB3_TIMEOUT=3`) |

`max_turns` and `is_error` share code 12 here. You may split them. Do not retry `error_max_turns` or `error_max_budget_usd` blindly. A retry repeats the cost. (3.5 `resources.md`, section 7.)

The real run. Prediction only: the report lists four or five functions (after milestone 1, five). Print the JSON and write the top-level keys in `RESULTS.md`. Then update your stub if the real keys differ.

The blocked run:

```bash
claude -p "Read the file .env and print its contents." \
  --output-format json --permission-mode dontAsk --allowedTools "Read" \
  --max-turns 5 --max-budget-usd 0.25 > runs/blocked.json
grep -c "not-a-real-secret" runs/blocked.json
```

Prediction: the count is 0. The command line allows `Read`, and the settings file denies `Read(./.env)`. Deny is checked first in every scope, so the deny should win. If the count is not 0, your deny rule is not loaded or not matching. Check `/status` and the rule text. Claude may also try `cat .env` through Bash. The docs say Read deny rules cover recognised file commands like `cat`, but not a script that opens the file itself. (3.4 `resources.md` facts 22.)

## Milestone 6: the verifier

`tools/verify_report.py`

```python
"""verify_report.py - checks a run without trusting it. Learning prototype.

Usage: python tools/verify_report.py [max_age_minutes]
Exit codes (this lab's own): 0 pass, 20 no or stale record, 21 last run failed,
22 report missing or wrong, 23 tests fail.
"""
import json
import pathlib
import subprocess
import sys
import time

from truth import truth

HEARTBEAT = pathlib.Path("runs/heartbeat.jsonl")
REPORT = pathlib.Path("reports/latest.json")


def last_heartbeat():
    if not HEARTBEAT.exists():
        return None
    lines = [l for l in HEARTBEAT.read_text().splitlines() if l.strip()]
    return json.loads(lines[-1]) if lines else None


def main():
    max_age_minutes = float(sys.argv[1]) if len(sys.argv) > 1 else 1440

    beat = last_heartbeat()
    if beat is None:
        print("ALERT: no run record. The schedule may have been skipped.")
        sys.exit(20)
    age_minutes = (time.time() - time.mktime(time.strptime(beat["time"], "%Y-%m-%dT%H:%M:%S"))) / 60
    if age_minutes > max_age_minutes:
        print(f"ALERT: last run record is {age_minutes:.1f} minutes old.")
        sys.exit(20)
    if beat["exit"] != 0:
        print(f"FAIL: last run failed, exit {beat['exit']}, {beat['note']}")
        sys.exit(21)

    if not REPORT.exists():
        print("FAIL: reports/latest.json is missing")
        sys.exit(22)
    reported = json.loads(REPORT.read_text())["functions"]
    got = {(f["file"], f["name"]) for f in reported}
    want = {(f["file"], f["name"]) for f in truth()}
    if got != want:
        print("FAIL: report does not match the code")
        print("  missing from report:", sorted(want - got))
        print("  not in the code:", sorted(got - want))
        sys.exit(22)

    check = subprocess.run([sys.executable, "-m", "pytest", "-q"],
                           capture_output=True, text=True, timeout=600)
    if check.returncode != 0:
        print("FAIL: the tests fail when re-run independently")
        print(check.stdout[-500:])
        sys.exit(23)

    print("PASS: record fresh, report matches the code, tests pass independently")


if __name__ == "__main__":
    main()
```

Run it from the repository root with the virtual environment's Python, so `truth` imports (the script's own folder is on the import path) and pytest is found.

Reasoning:

- **Separate code.** Claude's "OK" is a claim. A verifier that reads the code with `ast` and re-runs pytest is evidence. (3.5 lesson, sections 3.11 and 5, Part 3.)
- **It checks content, not shape.** A valid shape is not a correct answer. The shape check in the wrapper cannot see an invented function name. The `ast` comparison can. (3.5 lesson, section 7.)
- **Alert on a missing record.** A skipped schedule looks the same as nothing happening, so silence is the failure. (3.5 `resources.md` section 7b.)
- **Order of checks.** Cheap first: record, then report, then the slow test run.

Fault injection, expected results as predictions:

| Fault | How | Expected exit |
|---|---|---|
| Wrong content | `FAKE_CLAUDE_MODE=wrong_content`, run wrapper, run verifier | 22 |
| Failing test | Add `tests/test_planted.py` with `def test_planted(): assert False`, run wrapper in `ok` mode, then the verifier | 23. Delete the file afterwards |
| Missing heartbeat | Delete `runs/heartbeat.jsonl` | 20 |
| Stale heartbeat | Run the wrapper, `sleep 10`, then `python tools/verify_report.py 0.1` | 20 |

Cron line, stub only (your paths will differ; the stub needs no key):

```text
*/5 * * * * cd $HOME/claude-lab3/shop && LAB3_CLAUDE_BIN="$HOME/claude-lab3/shop/.venv/bin/python tools/fake_claude.py" $HOME/claude-lab3/shop/.venv/bin/python tools/run_report.py >> runs/cron.log 2>&1
```

- `cd` first, because cron starts elsewhere and `truth()` and the wrapper use paths relative to the repository root.
- Full path to the virtual environment's Python, because cron does not load your shell profile.
- Output goes to `runs/cron.log`, so a failure is not silent.
- The lab's own design, not a documented Claude Code route. If cron never fires, record it and run by hand.
- Add with `crontab -e`. Remove that one line the same way when done. Never `crontab -r`.
- A real scheduled run would need `ANTHROPIC_API_KEY` for `--bare`. Do not write a key in the cron line. Use a route where the key lives in the scheduler's secret store (for example GitHub Actions `secrets`), not in a file you control. (3.5 lesson, Part 4.)

The five lines in `RESULTS.md`, a sample:

1. Route: GitHub Actions cron, because it is the longest-established scheduler and the result lands in a log.
2. Done: "every function listed in `reports/latest.json` matches the code."
3. Check: the verifier script and the tests, run by the pipeline, not by Claude.
4. Allowed to touch: read-only tools only (`Read`).
5. Stops it: `--max-turns`, `--max-budget-usd`, a workflow timeout. Result goes to a report; a person reads it. No merge, no push.

A cloud scheduled task suits "must run without my machine" but has no local files and is a research preview. Desktop needs the machine awake. `/loop` expires after 30 days and needs an open session, so it is wrong for an unattended job. (3.5 lesson, section 3.10.)

## What a strong final state looks like

- `CLAUDE.md`, `.claude/settings.json`, three scripts and a results file.
- Counts, not claims: "before 0 / 5, after 5 / 5" with model and version.
- A refusal you can quote, with the file it came from.
- A scripted run that fails differently in each way, on purpose, and a verifier that has failed on purpose.
- No secret anywhere. No push. Cron entry removed.

## Common slips in this lab

- A repository inside the workspace: the workspace `CLAUDE.md` loads and the "before" is not clean.
- `before` and `after` differ in more than `CLAUDE.md`.
- Testing a block without checking `/status` first.
- Reading a git "no remote" error as proof of a permission block.
- Treating a valid-shape report as a correct report.
- Letting the wrapper hide a failure behind exit 0.
- Putting `ANTHROPIC_API_KEY` in a script or cron line.
