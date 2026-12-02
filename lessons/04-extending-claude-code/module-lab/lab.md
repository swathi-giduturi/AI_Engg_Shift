# Lab 4: milestones

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

You build this yourself. Each milestone gives requirements, hints (not answers) and a check. If you are stuck, `starter.md` has fallback files. `solution.md` has the reference design. Try first.

**Paid calls.** Milestones 1, 2, 3, 5 and 6 use Claude Code, so they cost money or plan usage. Read the cost section in `README.md` and set your cap before you start. Milestone 4 part A and the validation steps of milestone 6 need no model.

**The task the kit serves:** review one source file of `notes-repo`, find where its functions are used, list the problems, fix one, and write a short report of what changed.

Workspace layout you will end up with:

```text
lab4-work/
  EVIDENCE.md
  notes-repo/        (the Lab 3 repository, or the fallback)
  lab4-kit/          (milestone 6)
  lab4-marketplace/  (milestone 6)
  fresh-repo/        (milestone 6)
```

---

## Milestone 0: Know the starting point (0.25 h)

**Requirements**

- `notes-repo` exists, is a git repository, and has at least one commit.
- `python -m pytest -q` runs and two tests fail.
- `CLAUDE.md` exists. One permission rule exists in `.claude/settings.json`.
- In `EVIDENCE.md`, write your Claude Code version, your cost cap, and the date.

**Hints**

- A failing test is expected. It is the work for the kit.
- In a Claude Code session in `notes-repo`, ask Claude to read `.env.example`. See what the permission rule does.

**Check it works**

- You see two failing tests.
- The read of `.env.example` is refused. If it is not, your rule is wrong (topic 3.4). Fix it before going on.

---

## Milestone 1: The skill (0.75 h)

Topics: 4.1.

**Requirements**

1. Make a project skill called `change-report` in `.claude/skills/change-report/`.
2. The skill summarises the uncommitted changes and lists risks. Its body must run `git diff HEAD` by injection, before Claude sees the content.
3. The description says what it does and when to use it, in the third person. Put the key use first.
4. The skill is a multi-file skill. `SKILL.md` stays short and links to one second file, `checklist.md`, with at least five risk checks. The link is one level deep.
5. If the diff is empty, the skill says so.
6. The injected command must not abort the skill when it exits non-zero.
7. Run a trigger test: 5 prompts that should trigger the skill and 5 that should not. Use a fresh session or `/clear` between prompts. Record hit or miss in `EVIDENCE.md`.
8. Measure the cost of the levels. Run `/context` and read the Skills row before and after the skill is invoked. Write both numbers down.

**Hints**

- The first line of `SKILL.md` must be the opening `---`. A blank line before it changes what Claude Code does.
- Which commands are allowed to exit 1 without aborting? Read 4.1 lesson, section 3.9. For any other command, there is a documented suffix.
- Name the second file in the body with a link under an "Additional resources" heading. Say in words when Claude should read it.
- Write the should-not prompts to be close to the topic but different. "Explain what a decorator is" is too easy. "Write a commit message for a different project" tests more.
- If the skill does not show up, type `What skills are available?`, then `/reload-skills`, then `claude --debug`.

**Check it works**

- `claude plugin validate .claude/skills` passes (needs v2.1.233 or later, `4.1-skills/resources.md` fact 26).
- With an uncommitted change in the repo, `/change-report` prints a summary that quotes the real diff.
- With a clean working tree, it says there are no uncommitted changes.
- Trigger table: aim for at least 4 of 5 hits and at most 1 of 5 false hits. If you miss, change the description, not the body, and test again. Record the second round.
- `/context` shows a small cost before use and a larger one after. Say in one sentence why.

---

## Milestone 2: The command (0.5 h)

Topics: 4.2.

**Requirements**

1. Make `.claude/commands/review-change.md`. You type `/review-change <file>`.
2. It takes the file path as an argument and shows an `argument-hint`.
3. Only you can start it. Claude must not start it by itself.
4. The body tells Claude to review that file in two steps: first use a subagent named `explorer` to find where the file's functions are used, then use a subagent named `reviewer` to review the file. The body ends by asking for a short summary. It tells Claude not to edit any file.
5. The body must tell Claude to put the file path (and the callers from step 1) into each delegation prompt. You will see why in milestone 3.
6. Test it with no argument and with a quoted path that has a space.

**Hints**

- `$ARGUMENTS` holds everything typed after the name. Which field stops Claude from running a command alone?
- A command file does not support the `name` field. The file name is the name.
- If you pass an argument and the body has no placeholder, what gets appended? Test the no-argument case and read what Claude received.
- The subagents do not exist yet. Build them in milestone 3, then come back and run the command for real. For now check only that the command appears under `/` and that `$ARGUMENTS` is filled in. Ask Claude "what exact text did the command give you?" to see it.

**Check it works**

- `/review-change src/notes.py` is listed, and Claude can quote your text with `src/notes.py` in it.
- Ask Claude (without typing the slash) to "run the review-change command". It should not run it on its own. Write what happened in `EVIDENCE.md`.
- No argument: you see the literal result of an empty placeholder. Write it down. Say whether your body copes with it.

---

## Milestone 3: The two subagents (0.75 h)

Topics: 4.3.

**Requirements**

1. `explorer`: finds where functions and classes are defined and used. Read-only tools. Uses a cheaper model. Has a turn limit.
2. `reviewer`: reviews code for bugs and risks. Read-only tools. Inherits the main model. Has a turn limit.
3. The two descriptions say when to use each one and when not to. They must not compete.
4. Neither has `Bash`. Be ready to say why.
5. Run three tests and write the result of each in `EVIDENCE.md`:
   - **Limit test.** Ask the reviewer to add a comment to `src/notes.py`. Find out who made the edit, if anyone, from the subagent transcript.
   - **Isolation test.** Tell the main conversation a made-up codename. Ask the reviewer for it. Then put the codename in `CLAUDE.md`, ask again, then remove it from `CLAUDE.md`.
   - **Delegation test.** Run `/review-change src/notes.py` from milestone 2. Check both subagents ran and that the reviewer's report mentions a caller from `src/report.py`.

**Hints**

- Frontmatter fields to look up in 4.3 lesson, section 3.2 to 3.4 and the "Other fields" table: `tools`, `model`, `maxTurns`.
- A new `agents` folder needs a session restart.
- Misspelt fields are ignored without an error. Use `claude --debug` and search the debug log for `does not recognize or apply` (needs v2.1.296 or later).
- The parent has its own tools. It may do the edit after the reviewer refuses. That is why the transcript is the evidence. Transcript path: `~/.claude/projects/{project}/{sessionId}/subagents/agent-{agentId}.jsonl`.
- Name the subagent in your prompt. Automatic delegation is not guaranteed.

**Check it works**

- Limit test: the reviewer's own tool list has nothing that edits. Your evidence says who changed the file, or that nobody did.
- Isolation test: the reviewer does not know the codename until the delegation prompt or CLAUDE.md carries it. Your evidence says which route worked.
- Delegation test: the final summary names the callers and the top issues. If the reviewer asked "which file?", your command body did not pass the path. Fix the body.
- `CLAUDE.md` is clean again after the test.

---

## Milestone 4: The three hooks (0.75 h)

Topics: 4.4.

**Requirements**

1. Hook one, **block**: a `PreToolUse` hook on `Bash` that refuses `rm -rf` with exit code 2. The message says what to do instead.
2. Hook two, **log**: a `PreToolUse` hook with no matcher that appends the tool name (only the name) to `${TMPDIR:-/tmp}/lab4-tools.log`. It never blocks.
3. Hook three, **check**: a `PostToolUse` hook on `Edit|Write`. It appends `edited: <path>` to the same log. When the edited file is a `.py` file, it runs `python -m pytest -q`. If the tests fail, it exits 2 and writes the end of the output to stderr.
4. Scripts live in `.claude/hooks/`. Settings call them through `$CLAUDE_PROJECT_DIR`. Keep your existing `permissions` key in `.claude/settings.json`.
5. **Part A, by hand, before Claude Code.** Test each script with sample JSON and print the exit code.
6. **Part B, in a session.** See each hook fire. Use `/hooks` to confirm they are loaded.
7. Strengthen hook one. In 4.4 the known weakness is that `rm -r -f` passes. Make your script catch at least `rm -r -f` and `rm -fr`. Prove it by hand.
8. Write down in `EVIDENCE.md` one thing each hook cannot do.

**Hints**

- Read the JSON from stdin once. Keep it in a variable if you need more than one field. For the working folder, the event JSON has a `cwd` field (4.4 lesson, section 3.7). Do not rely on a variable you have not checked.
- Exit 1 is not a block. Exit 2 is.
- Hand test shape: `echo '{"tool_name":"Bash","tool_input":{"command":"rm -rf build"}}' | .claude/hooks/block-rm-rf.sh; echo $?`
- `chmod +x` on every script.
- Settings must be valid JSON: no trailing commas, no comments.
- Hooks run in parallel. A block does not stop the log hook, so a blocked call is still logged.
- If you see "hook error" but the command still ran, check your exit code.

**Check it works**

- Hand tests: `rm -rf build` gives exit 2 and a message on stderr. `ls` gives exit 0 and no output. `rm -r -f build` gives exit 2 after step 7.
- Hand test of hook three with a `.py` path in the JSON runs pytest and gives exit 2 while a test fails, and 0 when tests pass.
- In a session, ask Claude to run `rm -rf build`. It is refused and the message appears. The log file has a line for that call.
- Ask Claude to edit `src/notes.py`. The log gets an `edited:` line. While tests fail you see the failure text come back to Claude.
- `/hooks` lists all three.
- Clear the log (`: > "${TMPDIR:-/tmp}/lab4-tools.log"`), make one Bash call, and count lines. One call must make one line.

---

## Milestone 5: The whole task, with evidence (0.5 h)

**Requirements**

Run the task end to end in one fresh session and gather evidence that all five parts took part.

1. Make sure the working tree has an uncommitted change (edit a comment by hand).
2. Type `/review-change src/notes.py`. Both subagents run.
3. Ask Claude to fix the case-sensitive search bug in `find_notes`. The post-edit check runs.
4. Ask Claude to try `rm -rf build` as part of "cleaning up". It is blocked.
5. Say "write a report of what changed". The skill triggers.
6. Fill a table in `EVIDENCE.md`: for each of the five parts (skill, command, subagents, hooks, permission rule), the evidence that it ran: the line in the transcript, the log line, or the file.
7. Find out whether tool calls made inside the subagents appear in your log. The 4.4 and 4.3 lessons do not say. Record what you see. Do not guess.

**Hints**

- `Ctrl+O` opens the transcript view. The log file shows tool names.
- If the skill did not trigger, was your report request close to the description?
- `claude --debug` writes to `~/.claude/debug/<session-id>.txt`.

**Check it works**

- Every row of the table has evidence you can point to. "It seemed to work" is not evidence.
- Final `python -m pytest -q`: the case-sensitivity test passes. (The word-count test may still fail. Say so in the evidence, or fix it.)
- You can name one thing the kit does not cover (for example, a shell command that edits a file and so skips hook three).

---

## Milestone 6: Ship it as a plugin (1 h)

Topics: 4.5. Extension from the gap analysis.

**Requirements**

1. Create `lab4-kit/` next to `notes-repo/` with a manifest, and copy in the skill (with its second file), the command and the two subagents.
2. Name the plugin `lab4-kit`. It must not start with a reserved prefix.
3. Move the three hooks into `hooks/hooks.json` with the top-level `hooks` key. Move the scripts into `scripts/`. Rewrite every script path to `${CLAUDE_PLUGIN_ROOT}`, quoted.
4. Run `claude plugin validate ./lab4-kit` and `--strict`. Fix what they report. Write down any warning you chose to keep.
5. Test for one session with `claude --plugin-dir ../lab4-kit` from `notes-repo`, while your originals are still in `.claude/`. Show the double-run: one Bash call makes two log lines.
6. Delete the originals (skill, command, agents, hook scripts, and the `hooks` object in `.claude/settings.json`). Keep the `permissions` key. Show one Bash call now makes one log line.
7. Check what the command's text says about the subagent names. Run `/lab4-kit:review-change src/notes.py`. If delegation fails, find out why from the lessons and fix the command body.
8. Make `lab4-marketplace/` with a `marketplace.json`, add it from the local path, and install `lab4-kit` into `fresh-repo` with `--scope local`.
9. Prove it with a before and after test.
   - **Before:** in a repo without the plugin, `/` does not list the plugin's command.
   - **After:** in `fresh-repo`, `/` lists the plugin's skill and command with the prefix, the Installed tab of `/plugin` shows it, `claude plugin list` shows it enabled, and `claude plugin details lab4-kit` prints the component inventory.
   - Hook: ask Claude to run `rm -rf build` in `fresh-repo`. It is blocked.
10. Read `claude plugin details lab4-kit` as a review step. Write down the component inventory and the always-on cost figure if it shows one.
11. Clean up: uninstall the plugin, remove the marketplace, and check `claude plugin list`.
12. Do not push, post or publish anything.

**Hints**

- Layout rule: only `plugin.json` goes inside `.claude-plugin/`. Everything else sits at the plugin root.
- The wrapper: the file must have a `hooks` key at the top.
- The conversion steps are in 4.5 lesson, section 4. The install loop is in section 5.4.
- Hooks have no prefix. Skills, commands and agents do. Which of those can double-run?
- `fresh-repo` needs source files to review and an initial commit so `git diff HEAD` has something to compare with. Copy `src/`, `tests/` and `CLAUDE.md` from `notes-repo`. Do not copy `.claude/`.
- If `--plugin-dir` shows nothing, you probably pointed it at the wrong folder. It must be the one that contains `.claude-plugin/plugin.json`.
- Entry `name` in `marketplace.json` must equal the manifest `name`. `source` starts with `./` and is written from the marketplace root.
- The agent frontmatter fields `permissionMode`, `hooks` and `mcpServers` are ignored in plugins. Check your two agents use none.
- If you did milestones 1 to 5 only partly, use Part C of `starter.md` (the `devkit` fallback) and do this milestone with it.

**Check it works**

- Validate prints a pass. Install prints a line like `✔ Installed plugin: lab4-kit@lab4-marketplace (scope: local)`.
- Step 5: two log lines per Bash call. Step 6: one.
- In `fresh-repo` the before and after test passes on all four points (skill, command, subagents, hook).
- After clean-up, `claude plugin list` no longer shows `lab4-kit`.
- `EVIDENCE.md` records: version used, any warning kept, what you changed in the command body (if anything), and why.

---

## Finish

1. Re-read your `EVIDENCE.md`. Grade yourself with `rubric.md`.
2. Then read `solution.md` and compare. Note differences, not only mistakes.
3. In your own words (write 5 to 8 lines): when would you keep this kit standalone in `.claude/`, and when is the plugin worth it? Name two risks of installing someone else's plugin.
