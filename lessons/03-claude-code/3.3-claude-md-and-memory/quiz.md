# 3.3 Quiz — CLAUDE.md, memory files and instruction design

13 questions, from easy to hard (questions 11 to 13 were added 2026-11 for the long-session material). Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10 on questions 1 to 10, with questions 6 to 10 answered in full sentences, and at least 2 out of 3 on questions 11 to 13. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** What is a CLAUDE.md file, when is it loaded, and how does its content reach the model?

**2. (easy)** Name the four CLAUDE.md scopes, from broad to specific. For the last three, give the location and say who the file is for.

**3. (easy)** Give three differences between CLAUDE.md and auto memory. Then name one way to turn auto memory off.

**4. (easy)** True or false: "My project CLAUDE.md overrides my user CLAUDE.md, because it is closer to the code." Explain.

**5. (medium)** Rewrite each line so that it is concrete and can be checked. You may invent the details, as long as the result is checkable.

- a) `Format code properly`
- b) `Test your changes`
- c) `Handle errors well`

**6. (medium)** A repository's CLAUDE.md has grown to 400 lines. A colleague moves 300 of them into `docs/api-rules.md` and adds `@docs/api-rules.md` to CLAUDE.md. "Now it is short." What is wrong with this, and which two other ways of splitting the file would reduce what is in context at launch?

**7. (medium)** For each line, say whether it belongs in a project CLAUDE.md, and why. Use the docs' two questions where they apply.

- a) `Run one test file: pytest -q tests/test_cart.py`
- b) `The source code is in src/ and the tests are in tests/`
- c) `src/shop/legacy/ is still live but do not copy its patterns into new code`
- d) `This week: rename cart_total to basket_total`
- e) `Write high-quality, maintainable code`

**8. (medium)** You tell Claude early in a long session "in this repository, money is always integer pence". It follows that for an hour. After `/compact` it starts using floats. Why can this happen, and what is the fix?

**9. (hard)** You run a before and after test of one rule, 5 runs per condition. For each result, say what it most likely means and what you would check first.

- a) before 5 / 5, after 5 / 5
- b) before 0 / 5, after 0 / 5, and the script finished in a few seconds
- c) before 1 / 5, after 4 / 5

**10. (hard)** A CLAUDE.md contains `IMPORTANT: NEVER run database migrations against production`. It has been "strengthened" twice with more capitals, and Claude attempted a migration again last week. Explain, using the words deterministic and non-deterministic, why more emphasis does not solve this. What do the docs say the two possible causes of a missed line are, and what should the team do?

**11. (easy, added 2026-11)** Name the best control for each situation and say why: (a) the next task has nothing to do with the last one; (b) you are on the same task but the window is heavy; (c) Claude took a wrong path and edited three files; (d) Claude has missed the same point twice.

**12. (medium, added 2026-11)** In one session you gave a rule only in chat, you have a rule in the project-root CLAUDE.md, and you have a rule in a `.claude/rules/` file with `paths:` frontmatter. You run `/compact`. Which of the three is re-injected from disk, which is summarised away, and what happens to the third kind afterwards? What is the smallest change that makes the third rule persist?

**13. (hard, added 2026-11)** Claude wrote a file with its Write tool and ran a shell command that created another file. You open the rewind menu and pick "Restore code and conversation". (a) What do you expect to find afterwards, and why? (b) What do you do before choosing a code-restore option? (c) You want to try a different approach and keep the original conversation intact. What do you use instead of rewind?

---
---

## Answers

**1.** A plain markdown file of instructions and rules that you write. Claude Code loads it into the context window at the start of every session. It is delivered as a user message after the system prompt, not as part of the system prompt. It is context, not enforced configuration: there is no guarantee of strict compliance. — Lesson 3.1, 3.2.

**2.** Managed policy, user, project, local. — Lesson 3.4.

- User: `~/.claude/CLAUDE.md`. For you, in every project.
- Project: `./CLAUDE.md` or `./.claude/CLAUDE.md`. For the team, shared through source control.
- Local: `./CLAUDE.local.md`. For you, in this project only. Add it to `.gitignore`.

(Managed policy is a system path set by the organisation, for example `/Library/Application Support/ClaudeCode/CLAUDE.md` on macOS.)

**3.** Any three of these. — Lesson 3.5.

- You write CLAUDE.md. Claude writes auto memory.
- CLAUDE.md holds instructions and rules. Auto memory holds learnings and patterns.
- CLAUDE.md can be project, user or organisation scope. Auto memory is per repository, and stays on your machine at `~/.claude/projects/<project>/memory/`.
- CLAUDE.md loads every session. Auto memory loads only when it is on, and only the first 200 lines or 25KB of `MEMORY.md`.

To turn it off: the toggle in `/memory`, the project setting `"autoMemoryEnabled": false`, or the environment variable `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`.

**4.** False. Files are concatenated, not overridden. They are ordered from broad to specific, so the closer file is read last, but both are in context. If two instructions contradict each other, Claude may pick one arbitrarily. The fix for a conflict is to remove it, not to rely on order. — Lesson section 4, steps 3 and 4.

**5.** Example answers. Yours may differ. The test is whether a script or a glance could check each one. — Lesson 3.6, rule 1.

- a) `Use 2-space indentation`
- b) `Run npm test before committing` (or `Run pytest -q before committing`)
- c) `Use the error classes in src/shop/errors.py, never raise a bare Exception`

**6.** Imports do not save context. An imported file loads together with the CLAUDE.md that imports it, so the same 400 lines are in context at launch. The file only looks short. Two ways that do reduce it: a path-scoped rule in `.claude/rules/` with `paths:` frontmatter, which loads only when Claude reads, writes or edits a matching file; and a CLAUDE.md in a subdirectory, which loads on demand when Claude touches a file in that folder. Before splitting, also delete lines Claude can find by reading the code. — Lesson 3.8 and mistake 11.

**7.** — Lesson 3.6, rules 1 and 2, and section 7.

- a) Belongs. Exact commands, including how to run one test file, are the first thing the docs list.
- b) Does not belong. Claude can find this by reading the code, and it would go and look. Both answers are yes.
- c) Belongs. It is a place where the code is misleading. The folder looks like a pattern to copy.
- d) Does not belong. A one-off instruction goes in the prompt.
- e) Does not belong. It is vague and cannot be checked.

**8.** The instruction existed only in the conversation. Compaction can lose instructions that were given only in conversation. The project-root CLAUDE.md is re-read from disk and re-injected after `/compact`, so a durable instruction belongs there. The fix: add a concrete line such as `Money is an integer number of pence, never a float` to the project CLAUDE.md. — Lesson section 4, step 9, and mistake 13.

**9.** — Lesson section 5 and mistakes 7, 9, 10, 6.

- a) The test shows nothing about the file. Either Claude follows this rule by default, or something else carries the rule to "before". Check that the prompt does not state the rule, that no CLAUDE.md sits above the test folder, what is in `~/.claude/CLAUDE.md`, and that auto memory is off. If all are clean, pick a rule where the default behaviour differs.
- b) Most likely every run failed. A failed run may give empty output or error text in `result` (the docs say in-run failures such as missing authentication are printed as the result on stdout), and the lesson's script counts either as "no rule followed". Check the exit code of `claude -p` and count failed runs apart. The docs do not say the exit code is always non-zero for in-run failures, so also read a saved reply. If the runs did succeed, check with `/context all` that the file loads.
- c) The file changes behaviour: 1 of 5 without it, 4 of 5 with it. It is a rate, not a guarantee. One run in five still missed. Report both counts. Remember what it covers: one rule, one prompt, one model, five runs. If the rule can have no exceptions, 4 / 5 says it needs a deterministic control.

**10.** CLAUDE.md is a non-deterministic control: the text goes to the model and the model decides, so the result can differ from run to run. Emphasis is still only text handed to the model. A deterministic control is enforced by the harness, so the result is the same every time: hooks, deny rules and managed settings. The docs name two causes for a missed line: the file has grown long enough that the line gets lost, or the line is a rule that cannot have exceptions, in which case it belongs in a hook. This rule cannot have exceptions, and one miss is costly. The team should block the action with a `PreToolUse` hook (topic 4.4) or a deny rule (topic 3.4), keep one plain line in CLAUDE.md as explanation if it helps, remove the capitals, and shorten the file. — Lesson 3.3, section 7, mistakes 3 and 4.

**11. (added 2026-11)** — Lesson 3.10, section 4 decision diagram, mistakes 14 and 15.

- a) `/clear`. It costs nothing. A `/compact` here would carry a summary of the old task into the new one.
- b) `/compact`, ideally with a focus such as `/compact focus on the API changes`, so the summary keeps what matters. It is the same task, so the history is still useful.
- c) `Esc` to stop, then `/rewind` (or `Esc` twice on an empty prompt) and pick the message. Choose Restore code and conversation to go back fully. Commit or stash in Git first.
- d) `/clear` and write one better prompt. A third correction adds to a conversation that already holds two failed attempts.

**12. (added 2026-11)** — Lesson section 4, steps 10 to 12, and mistake 17.

The project-root CLAUDE.md is re-injected from disk. The chat-only rule can be lost, because the summary keeps requests and key code snippets but may drop detailed early instructions. The `paths:` rule was loaded on demand into message history, so compaction summarises it away. Claude Code reloads it on demand when Claude next reads, writes or edits a matching file. The smallest change is to drop the `paths:` frontmatter, which turns it into a rule that loads at launch, or to move the line into the project-root CLAUDE.md. (If the rule really is only for one area and may fade, `paths:` is still the right tool. The change is for rules that must hold right after a compaction.)

**13. (added 2026-11)** — Lesson "Rewind limits" and mistake 16.

- a) The file written with the Write tool is removed, because it was tracked. The file created by the shell command is probably still there, because a file changed only by Bash commands is not tracked by `/rewind`. Checkpoints are "not a replacement for version control". (Check with `git status`; the content team did not run this.)
- b) Commit or stash in Git, so any Bash-made change can be recovered or reverted with Git.
- c) `/branch [name]` or `claude --continue --fork-session`. A Summarize option stays in the same session, like a targeted `/compact`.
