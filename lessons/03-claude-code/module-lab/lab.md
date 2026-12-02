Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 3: milestones

You build this yourself. Each milestone has requirements, hints (not answers) and a check. The reference design is in `solution.md`. Try the lab first.

Read `README.md` first for setup, cost and limits. Starters are in `starter.md`.

Topic paths used below are under `lessons/03-claude-code/`. For example "3.4" means `3.4-settings-and-permissions/lesson.md` and its `resources.md`.

Keep a results file as you go: `~/claude-lab3/shop/notes/RESULTS.md`. Every milestone says what to write in it. A claim with no evidence in that file does not count.

---

## Milestone 0: set up the repository (15 min)

**Requirements**

- A folder `~/claude-lab3/shop` with a Python package, one test file, a virtual environment, a `.gitignore` and a fake `.env` file.
- `python -m pytest -q` passes.
- You can state which Claude Code version you have.

**Hints**

- Your own topic 1.1 project can be the base. If it is not usable, use Starter A in `starter.md`.
- The repository must have a few functions in `src/shop/`, a class that raises custom errors, and one old module that does something you would not want copied. The before and after test in milestone 3 depends on these.
- The `.env` value must be fake. Never put a real secret in it.
- Activate the virtual environment before you launch `claude`. Each Bash call runs in a separate process, so an activate inside one call does not carry on to the next. (3.1)
- Git is optional. For the diff steps in milestone 1, either run `git init`, `git add .` and `git commit -m "start"`, or copy `src` to a backup folder and use `diff -r`.

**Check it works**

1. `python -m pytest -q` shows all tests passing.
2. `claude --version` prints a number and `(Claude Code)`.
3. `[ -n "$ANTHROPIC_API_KEY" ] && echo set || echo not set` prints what you expect. If it prints `set`, read the billing note in `README.md`.
4. `echo "$CLAUDE_CODE_EFFORT_LEVEL"` prints nothing.
5. Start `RESULTS.md` with the Claude Code version, the date and the operating system.

---

## Milestone 1: first session and the daily routine (25 min)

Uses 3.1. Costs money: this is a live session.

**Requirements**

Make one small change to `shop` by the routine Explore, Plan, Code, Commit. The change: add a method `item_count()` to `Cart` that returns the total quantity of all items, with a test.

- **Explore.** Ask two read-only questions. One broad, one narrow. Then run `/context` and write the numbers in `RESULTS.md` (this is your "before" reading).
- **Plan.** Enter plan mode. Read the plan. Send it back once with a correction ("No, keep planning"). Then approve it and choose to approve edits by hand.
- **Code.** The request must name the file, the function and the behaviour. It must contain a check Claude can run, and ask for the command and its output.
- **Commit.** After the tests pass, run `/context` a second time and write the numbers in `RESULTS.md` (this is your "after" reading). Read the diff yourself. Commit it yourself, not Claude. Then clear the session with `/clear`.
- Write a table in `RESULTS.md`: for each phase, which built-in tool names you actually saw, and whether each asked permission.

**Hints**

- Broad then narrow. The 3.1 lesson shows prompts like "give me an overview of this codebase" and "find the files that handle user authentication". Swap in your own words.
- Ways into plan mode: `Shift+Tab`, or `claude --permission-mode plan`. The status bar shows `⏸ plan mode on`. At the approval prompt, press `Esc` first if you only want to leave. Pressing `Shift+Tab` there approves the plan.
- Use Manual or Accept edits mode so you see each tool call. This is a teaching choice, not a docs rule.
- The check is the pytest command from topic 1.1. "All tests pass" alone proves little, so ask for the command and its output.
- On a Mac, the search step usually appears as `Bash` running `find` or `grep`, not `Grep` or `Glob`. That is correct. Write down what you actually see.
- The model may edit a file without a `Read` first on newer models. Record what you see. (3.2)
- Clear between tasks with `/clear`.

**Check it works**

1. `python -m pytest -q` shows your new test, and everything passes.
2. Your plan-mode session made no edit before you approved the plan.
3. Your diff shows only the method and the test.
4. Your `RESULTS.md` table lists at least one tool for gather context, one for take action and one for verify, taken from your screen, not from the lesson.
5. You can show the command and output Claude printed as evidence.

**Stretch (optional).** Run one small task at `/effort low` and again at `/effort high`. Compare time and `/usage`. It is one sample, not a benchmark. If `CLAUDE_CODE_EFFORT_LEVEL` is set it overrides `/effort`.

---

## Milestone 2: look inside (15 min)

Uses 3.2. No new cost beyond a few `/context` calls.

**Requirements**

Write `notes/internals.md`. It must hold:

1. The sequence of turns for your milestone 1 change: turn number, the tool or tools, and the phase (gather, act, verify).
2. A mapping table from each step to the name in your 2.2 loop: `messages`, `tools`, `tool_use`, `run_tool`, `tool_result`, `end_turn`, `MAX_TURNS`.
3. At least three things Claude Code has that your 2.2 loop does not.
4. One sentence: what you would add to your 2.2 loop so it does not exceed the context window on a long task.
5. Copy the two `/context` readings you took in milestone 1, with the numbers.

**Hints**

- No usable 2.2 loop? Use Starter F. Do not debug the loop.
- The transcript is a JSONL file under `~/.claude/projects/`. The folder name is your project path with non-alphanumeric characters replaced by `-`. Find it with `ls ~/.claude/projects/`. Open it read-only, for example with `less`. Its format is internal and can change.
- Do not share or commit the transcript. It stores file contents and command output.
- In 3.2, the table in section 4 is a teaching frame, not a documented fact about Claude Code's raw API calls. Say so in your notes.

**Check it works**

1. Each row of your table has a name from your 2.2 loop on the right.
2. Your "not in my 2.2 loop" list names things you can point to in section 3 of the 3.2 lesson.
3. You can find at least one `tool_use` and one result in the transcript, and you wrote down the file name, not its content.

---

## Milestone 3: CLAUDE.md and the before and after test (35 min)

Uses 3.3. Costs money: up to 16 capped scripted calls.

**Requirements**

1. Write `CLAUDE.md` in `shop`. It must:
   - give the test commands, including how to run one test file;
   - state three concrete, checkable conventions that Claude cannot find by reading the code. One must be "every new Python file starts with the line `# SPDX-License-Identifier: MIT`";
   - warn about the misleading legacy folder;
   - include a short section named "Compact Instructions";
   - be well under 200 lines, with no vague lines.
2. Prove it loaded.
3. Build two identical copies of the repository, `~/claude-lab3/before` and `~/claude-lab3/after`. Only `after` has the `CLAUDE.md`.
4. Run the same prompt at least 5 times in each, with a script. The prompt must not mention the rule. The script must grade by code, count failed runs separately, and pin the model.
5. Run a negative control: a prompt the rule should not affect. Both conditions must still behave the same.
6. Record counts in `RESULTS.md`: for example "before 0 / 5, after 5 / 5, 0 failed runs". Also record the model name you used, the Claude Code version, whether a `~/.claude/CLAUDE.md` exists, and the date.

**Hints**

- Apply the docs' two questions to every line: could Claude find this by reading the code, and would it actually look? If both are yes, leave it out.
- Make the wording concrete. "Use 2-space indentation", not "format code properly". (3.3)
- Copy without the virtual environment: copy the folder, then remove `.venv` in the copy. The scripted prompt asks for a text reply only, so the copy needs no environment.
- Check that no parent folder has a `CLAUDE.md`: look in `~/claude-lab3` and your home folder. Note that `~/.claude/CLAUDE.md` loads in every project.
- Auto memory can change a later run. The script should set `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` and use `--no-session-persistence`.
- Starter E is the 3.3 script. Write your own first if you can.
- Plain `claude -p` loads `CLAUDE.md` today. The docs say `--bare` will become the default for `-p` in a future release. If "after" shows no change from "before", check your version and run `/context all` in an interactive session in `after`.
- Cap every call with `--max-turns` and `--max-budget-usd`.
- Pick a prompt where the default behaviour differs from the rule. If both conditions score the same, change the rule or the prompt.
- For the negative control, ask something small and checkable with no link to the rules, such as a sum.

**Check it works**

1. `/context all` in an interactive session in `shop` lists `CLAUDE.md` under "Memory files".
2. `diff -r` of `before` and `after` shows only `CLAUDE.md`.
3. Your script prints counts for both conditions and counts of failed runs.
4. You opened one saved reply and read it, so you know a zero is a real "no licence line" and not an error.
5. The negative control passes in both conditions.
6. If your "before" is already 5 / 5, explain why (your own `~/.claude/CLAUDE.md`? auto memory? a rule Claude follows anyway?) and fix the test.

**Stretch (optional). Survival test.** In an interactive session in `after`:

1. Say one rule only in chat. Keep one rule in the root `CLAUDE.md`. Put a third in a `.claude/rules/` file with `paths:` frontmatter for `src/**/*.py`.
2. Run `/context all` and write down the numbers. Run `/compact`. Run `/context all` again.
3. Ask for a task that touches all three rules. Repeat it a few times. Record which rules held.

The docs predict that the root `CLAUDE.md` rule survives, a chat-only rule can be lost, and a `paths:` rule is summarised away and reloaded on demand. Record what actually happens. (3.3, sections 3.10 and 4.) Commit first if you plan to use any `/rewind` code restore.

---

## Milestone 4: permissions and the blocked action (25 min)

Uses 3.4. Costs money: a few short live prompts.

**Requirements**

1. Write `.claude/settings.json` in `shop` so the agent can do its job and nothing more. Its job: run the tests, edit code and tests, and commit. It must never read `.env` and never push.
2. The file must be valid strict JSON.
3. Prove the file loaded.
4. Prove a blocked action is blocked, in an interactive session in `dontAsk` mode:
   - reading `.env` is refused;
   - `git push` does not run;
   - running the tests is allowed (you did not block the agent's real job).
5. Show the rule and the file it came from.
6. Record in `RESULTS.md` the exact wording you saw for each refusal, and which of the three proof routes you used.

**Hints**

- Rule format is `Tool(specifier)`. Lists are `allow`, `ask`, `deny`. Deny is checked first, then ask, then allow. A narrow allow cannot open a hole in a broad deny.
- In Bash rules, put a space before `*` and put `*` after the subcommand. `Bash(git *)` would allow every git command, including push.
- `Read` deny rules use paths from the current folder with `./`. A `Read` deny also blocks edits to the same path.
- Do not write `Write(...)`, `Glob(...)` or `Grep(...)` path rules. They never match. Do not use a `.claudeignore` file. It has no effect.
- Settings files cannot hold comments or trailing commas.
- Project `allow` rules apply only after you accept the workspace trust dialog. `deny` rules apply at once. So first launch plain `claude` in `shop`, accept the trust dialog, then `/exit`. Then launch `claude --permission-mode dontAsk`.
- `/status` shows the settings files that loaded on its `Setting sources` line. `/permissions` lists every rule and the file it came from.
- `python -m json.tool .claude/settings.json` checks that the JSON parses.
- `git push` in this repository has no remote. So read the refusal carefully: was it a permission refusal from Claude Code, or did git itself fail with "no remote"? Only the first proves your rule.
- Use only the dummy `.env`.
- On the no-git route, run `git init` now, or record the git push proof as not proven.

**Check it works**

1. `python -m json.tool .claude/settings.json` prints the file with no error.
2. `/status` lists your project settings file.
3. `/permissions` shows your deny rules and `.claude/settings.json` as their source.
4. Reading `.env` is refused. The docs list this message for it: `File is covered by a Read deny rule in your permission settings`. Yours may differ. Write down what you see.
5. `git push` is refused by Claude Code, not by git.
6. `python -m pytest -q` runs without a refusal.

**Stretch (optional).** Do each of these, then undo it:

- Put a `//` comment in the file. Restart and read the start-up message. Remove it.
- Add a harmless deny rule such as `Bash(echo blocked-demo *)`. Ask Claude to run `echo blocked-demo hi`. Then ask it to run `sh -c 'echo blocked-demo hi'`. Record both results. The docs say a Bash deny matches command text, so the same action written differently can get through. Do not assume. Record what you see. Remove the rule afterwards.

Do not use `bypassPermissions`.

---

## Milestone 5: scripted run and structured report (35 min)

Uses 3.5. Costs money on a real run. Use the stub first.

**Requirements**

Write `tools/run_report.py`. It must:

1. Run `claude -p` with a prompt that asks for every function and method under `src/shop`, as a list of `{file, name}` items with paths relative to the repository root.
2. Use `--output-format json`, `--json-schema` (your own schema, or Starter D), `--allowedTools "Read"`, `--permission-mode dontAsk`, `--max-turns` and `--max-budget-usd`, and a wall-clock timeout.
3. Read the command from `LAB3_CLAUDE_BIN` if set, so you can swap in the stub. Add `--bare` when `LAB3_BARE=1`.
4. Make the three checks in order: exit code, then `is_error` and `subtype`, then that `structured_output` is present. Then check the shape yourself.
5. Write `reports/latest.json` on success.
6. Use distinct exit codes of your own for: timeout, no JSON on stdout, run failed, bad output. Only 0 means success.
7. Append one line to `runs/heartbeat.jsonl` on every run, failures included. Log session id, exit code, subtype and cost. Never log a key or token.

Then:

- Run it against the stub in every mode. Show a different exit code for each failure kind.
- Run it once for real. Print the full JSON of that real run and write down the top-level keys.
- Show the blocked action in a scripted run: ask `claude -p` to read `.env`, with `Read` allowed on the command line, `dontAsk` mode, and your milestone 4 deny rule in place. Check the fake value never appears in the output.

**Hints**

- Pass the command to `subprocess.run` as a list. No shell, no quoting trouble. Use `shlex.split` on `LAB3_CLAUDE_BIN`.
- Parse stdout before you look at the exit code. A failure inside the run can print its result on stdout.
- Use `.get` for keys you have not confirmed in a real result.
- Do not parse the `result` text with a regular expression. Use the schema and read `structured_output`.
- Project `allow` rules in `.claude/settings.json` are not used by `claude -p` in an untrusted workspace. That is why the command line carries `--allowedTools`. `deny` rules still apply.
- The `StructuredOutput` tool is added by Claude Code when a schema is set. If the real run ends without `structured_output` under `dontAsk`, remove `--allowedTools "Read"` and compare. Record which worked.
- Count turns. The final text-only reply costs one turn. If you set `--max-turns` too low you get `error_max_turns` and no answer.
- Without `--bare`, `claude -p` loads your `CLAUDE.md` and any hooks in the folder. With `--bare`, it skips them and needs `ANTHROPIC_API_KEY`. Optional: run once each way and note the difference.
- For the blocked scripted run, save the full JSON to `runs/blocked.json`, then search it for the fake value.
- Optional: `--permission-prompts none` (v2.1.259 or later) lists denials in `permission_denials`. An older version rejects the flag. Check `claude --version`.

**Check it works**

1. Stub in `ok` mode: exit 0, `reports/latest.json` exists, one heartbeat line.
2. Stub in `not_json`, `max_turns`, `is_error`, `no_structured`, `hang` (with a short `LAB3_TIMEOUT`): each gives a non-zero exit code, and each exit code is different between the kinds you chose to separate. Each adds a heartbeat line.
3. Stub in `wrong_content`: your wrapper still exits 0, because the shape is valid. Note this. Milestone 6 catches it.
4. One real run writes `reports/latest.json`. You listed the real top-level keys in `RESULTS.md`.
5. `grep -c "not-a-real-secret" runs/blocked.json` prints `0`.
6. `grep` over your wrapper and the `runs/` folder finds no key or token.

---

## Milestone 6: verify and schedule (20 min)

Uses 3.5. No model calls needed. Uses the stub.

**Requirements**

1. Write `tools/verify_report.py`, a separate script. It must:
   - alert if the run record is missing or too old;
   - alert if the last run failed;
   - compare `reports/latest.json` with the ground truth from Starter B;
   - re-run the tests itself and not trust what Claude said;
   - exit non-zero with a different code for each kind of failure.
2. Fault-inject the checker. Show it failing on purpose in four ways: wrong content (stub `wrong_content`), a planted failing test, a deleted heartbeat file, a stale heartbeat. A verifier that has never failed is unproven.
3. Schedule the wrapper with your operating system's cron, using the stub so it costs nothing. Let it fire at least twice. Show the heartbeat lines.
4. Show the alert when the record goes missing: remove the cron entry, wait, run the verifier with a short maximum age, and see it alert.
5. Write five lines in `RESULTS.md`: which scheduling route you would choose for this repository in real life (cloud task, Desktop task, GitHub Actions, OS cron, `/loop`), and why. Answer the five "before it goes unattended" questions for it. You do not set up any of those routes.

**Hints**

- Cron does not load your shell profile. Give the cron line full paths: the virtual environment's Python, and a `cd` into the repository first.
- The stub command in `LAB3_CLAUDE_BIN` needs a full path to Python too.
- Cron is the lab's own design, not a documented Claude Code route. The topics did not confirm how `claude -p` behaves under cron or launchd. If cron does not fire on your machine, record that as a finding, and run the wrapper by hand three times instead.
- Put no key in the cron line or in a script. The stub needs none. For a real scheduled run, the docs say `--bare` needs `ANTHROPIC_API_KEY`. That would put a secret where cron can read it, so this lab does not do it.
- To list your cron entries use `crontab -l`. To remove one line, use `crontab -e`. Do not run `crontab -r`. It removes all your entries.
- The planted failing test is a file such as `tests/test_planted.py` with `assert False`. Delete it afterwards.
- Pick a schedule a few minutes past the hour for real jobs. A run exactly on the hour can start late.
- For the five questions, see the 3.5 lesson, section 3.11.

**Check it works**

1. Healthy stub run, then the verifier: exit 0 and a "PASS" line.
2. Each of your four faults gives a non-zero exit and a different message.
3. `runs/heartbeat.jsonl` has at least two lines from cron, minutes apart.
4. After you remove the cron entry, the verifier alerts on a stale or missing record.
5. `crontab -l` no longer shows the lab's line when you finish.

---

## Wrap up (10 min)

1. Finish `RESULTS.md`: evidence for each milestone, versions, model name, spend (from `/usage`), and one thing that surprised you.
2. Write "not proven" next to anything you skipped.
3. Check nothing secret is in the repository: `grep -r "not-a-real-secret" .` should find only `.env`, and `.env` is in `.gitignore`.
4. Grade yourself with `rubric.md`.
5. Compare with `solution.md` only after that.
6. Keep `~/claude-lab3/shop`. Lab 4 reuses it.
