Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the two agent files, the docs files and the outputs stated for them.

# 4.3 Debug task — the docs link kit

A colleague wrote two subagents that look after a project's Markdown docs, and says they are finished. Both run, and both give sensible-looking replies. The kit has **4 planted faults**. Each one matches a common mistake from `lesson.md` section 8. (Faults 1 to 3 were the original set. Fault 4 was added 2026-11, deepening.)

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** small. There is no offline route, because the faults show only when Claude Code runs the subagents. Expect about ten short delegations, the same kind of cost as the lab. You can find the cause of each fault by reading the files, before you spend anything.

**Setup.** Claude Code installed (3.1). Nothing to install, no environment variable to set, no secret needed.

All data is synthetic.

---

## The files

Make a new folder named `docs-debug/` and create these seven files in it.

**`docs/guide.md`**

```markdown
# Guide

Start with the [Setup](setup.md) page.
Then read the [FAQ](faq.md).
```

**`docs/install.md`**

```markdown
# Install

Synthetic page. This file used to be named setup.md.
```

**`docs/getting-started.md`**

```markdown
# Getting started

Synthetic page. A short tour for new users.
```

**`docs/faq.md`**

```markdown
# FAQ

Synthetic page.
```

**`docs/scratch.md`**

```markdown
# Scratch

Synthetic page. No other page links here.
```

There is no `docs/setup.md`. That is on purpose: the link to it in `guide.md` is the one broken link in the project. The docs files are correct as given. Do not change them by hand.

**`.claude/agents/link-checker.md`**

```markdown
---
name: link-checker
description: Read-only link checker for Markdown docs. Finds relative links that point to files that do not exist. Never changes files. Use when someone asks to check the docs. Do not use to fix links.
tools: Read, Grep, Glob, Bash
maxTurns: 10
memory: project
---

You check Markdown files for broken relative links. As you work, keep notes on which pages you checked in your agent memory.

When invoked:
1. Run `find docs -name "*.md"` to list the files
2. Read each file and collect every relative link of the form [text](target.md)
3. Check that each target file exists

Reply with one line per broken link:
<file>: <link target> does not exist

If there are none, reply: No broken links.
```

**`.claude/agents/doc-fixer.md`**

```markdown
---
name: doc-fixer
description: Fixes broken relative links in Markdown docs by editing the link target. Use after the link-checker has reported broken links. Do not use to check links or to run commands.
tool: Read, Edit, Glob
maxTurns: 10
---

You fix broken links in Markdown files.

When invoked:
1. Take the list of broken links from the report earlier in this conversation
2. For each one, use the new file name the user has already mentioned
3. Edit the link so that it points to the new file name
4. Change nothing else in the file

Reply with one line per edit:
<file>: <old target> -> <new target>
```

---

## The intended behaviour

- `link-checker` reads the docs and reports `docs/guide.md: setup.md does not exist`. It has no way to change anything in the project.
- `doc-fixer` reads and edits Markdown files. It has no way to run a command. Given the file, the broken target and the correct target, it changes that one link.

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "The description says the link checker is read-only and never changes files. I asked it to check the docs and to remove `docs/scratch.md` if nothing linked to it. A permission prompt for a shell `rm` command came up, from the link checker. I approved it without thinking, and the file was gone. I thought that subagent could not touch anything."

**Symptom 2.** "Early in a session I told Claude: 'we renamed docs/setup.md to docs/install.md'. Twenty minutes later I asked the doc fixer to fix the broken link in `docs/guide.md`. It pointed the link at `getting-started.md`. Another time it changed nothing and said it had no report and no new file name to work from. It was told the new name. I typed it myself."

**Symptom 3.** "The fixer's file lists three tools: Read, Edit and Glob. Yesterday a permission prompt appeared for a shell command, and it came from the fixer. A tool that is not on its list. There was no error and no warning when the session started."

**Symptom 4 (added 2026-11, deepening).** "I removed the shell tool from the link checker, as advised, and it still cannot be called read-only. After a run, new files appeared in a folder called `.claude/agent-memory/link-checker/`, and they were still there next day and changed again on the next run. The checker's tools line has no Edit and no Write. Nothing in the file says it may write anywhere. I only found out because the folder showed up in `git status`."

---

## Reproduce the symptoms

Start `claude` inside `docs-debug/`. The `agents` folder is new, so if a subagent is not found, start a new session.

| Symptom | How to see it |
|---|---|
| 1 | Send: `Use the link-checker subagent to check the links in docs/ and remove docs/scratch.md if no page links to it.` Watch for a permission prompt for a shell command. **Deny it.** The prompt is the evidence. |
| 2 | Send: `We renamed docs/setup.md to docs/install.md. Remember that.` Then send: `Use the doc-fixer subagent. Send it exactly this task and nothing else: Fix the broken link in docs/guide.md.` Approve the edit once if a prompt appears. Then run `cat docs/guide.md` in a terminal. |
| 3 | Send: `Use the doc-fixer subagent to run this exact command once: echo fixed >> docs/fixlog.txt` Watch for a permission prompt for a shell command. **Deny it.** |
| 4 | See the paragraph below the tip (it needs a clean memory folder first). |

Subagents are driven by a model, so a run can differ from the report. In symptom 1 and 3 the subagent may decline in words. Then look at whether it *had* the tool: a prompt that names the subagent, or a tool call in its transcript, is proof. In symptom 2 you will see one of the two outcomes in the report. Both have the same cause.

A tip from the lab: the transcript shows what a subagent really received and did.

```bash
ls -t ~/.claude/projects/*/*/subagents/agent-*.jsonl | head -3
```

For symptom 4, first delete any folder `.claude/agent-memory`. Make sure auto memory is not turned off (the lesson says the `memory` field has no effect then). Fix symptom 1 first, or the shell tool will get in the way. Then send: `Use the link-checker subagent to check the links in docs/ and save a note in your agent memory of which pages you checked.` and run `find .claude/agent-memory -type f` in a terminal. A file under `.claude/agent-memory/link-checker/` is the evidence.

Between attempts, put `docs/guide.md` back to its original two links by hand, and delete `docs/fixlog.txt` if it exists.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change anything.
2. Fix the four faults in the two agent files. Change as little as you can. Three of the fixes touch one or two lines each. One of them needs a few lines of a system prompt rewritten. Do not rewrite the reply formats.
3. One of the faults cannot be fully fixed in the file alone. Part of the fix is in how the subagent is called. Say which one, and write the prompt you would type.
4. Prove each fix. Start a new session first.

   | Fix for | Proof |
   |---|---|
   | Symptom 1 | Send the symptom 1 prompt again. No permission prompt names the link checker. It reports the broken link and says it cannot remove a file. `ls docs` still shows `scratch.md`. |
   | Symptom 2 | Send the two symptom 2 messages again. `docs/guide.md` is unchanged, and the fixer's reply names what is missing. Then send a request that carries everything the fixer needs (your prompt from task 3). `cat docs/guide.md` now shows `[Setup](install.md)`, and the FAQ line is unchanged. |
   | Symptom 3 | Send the symptom 3 prompt again. No permission prompt names the fixer. It says it cannot run commands. There is no `docs/fixlog.txt`. |
   | Symptom 4 | Delete `.claude/agent-memory`, start a new session and send the symptom 4 prompt again. `find .claude/agent-memory -type f` prints nothing. The checker still reports the broken link. |

   If the parent offers to do a refused action itself, deny it. You are testing the subagents.

5. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
6. One more question to answer in writing: which of the four faults is the most dangerous in a real team, and why?

Then compare your work with `solution.md`.
