# 3.3 Interview questions — CLAUDE.md, memory files and instruction design

Five questions an interviewer may ask for an agent engineering role (two more, questions 6 and 7, were added 2026-11 for long sessions). They map to JD line R3: write and maintain CLAUDE.md files, prompts and system instructions that produce consistent, high-quality agent behaviour.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my parcel test I measured ..." is stronger than a general statement.

---

## Question 1 — You join a team that has just started using Claude Code on an existing repository. How do you write its CLAUDE.md?

**A strong answer contains**

- What the file is: plain markdown, loaded into context at the start of every session, delivered as a user message after the system prompt. It is context, not configuration.
- A starting point: `/init` generates a first version from the codebase. Then you cut it down, because a generated file tends to include what Claude could read from the code.
- The test for every line, the docs' two questions: "Could it find this by reading the code? Would it actually go and look?" If both are yes, leave it out.
- What belongs: exact test, typecheck and lint commands and how to run one test file; places where the code is misleading; decisions that are not in the repository; anything corrected twice already.
- How lines are worded: concrete and checkable. "Use 2-space indentation", not "Format code properly".
- Shape and size: markdown headers and bullets, target under 200 lines, no contradictions.
- Where it lives: the project file in source control for the team; personal preferences in `CLAUDE.local.md` (in `.gitignore`) or `~/.claude/CLAUDE.md`.
- No secrets, because the file is shared.

**A common weak answer**

"I'd document the project in it: the architecture, the folder structure, the tech stack, and our coding standards." This describes a README. Most of it is what Claude can read from the code, it makes the file long, and a longer file reduces adherence. It also never says how a line should be worded.

---

## Question 2 — How do you know your CLAUDE.md actually works?

*This is the question behind the word "consistent" in the job description.*

**A strong answer contains**

- Why one try proves little: compliance is not guaranteed, so adherence is a rate. You measure it over several runs.
- The design: two copies of the repository that differ only by the CLAUDE.md. The same prompt, 5 to 10 runs per condition, the same `--model`, run with `claude -p`.
- A grader in code (for example a `grep` for an exact line), not a judgement by eye.
- A rule that code can check, and a prompt that does not state the rule and where the default behaviour differs from it.
- What is held constant and why: auto memory off (`CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`), `--no-session-persistence`, no CLAUDE.md above the test folder, the user file noted because it loads in both.
- Failed runs counted apart from runs that broke the rule, using the exit code.
- A negative control: a prompt the rule should not affect.
- Spend capped with `--max-turns` and `--max-budget-usd`.
- The result as counts, such as "1 / 5 before, 5 / 5 after", with its limits: one rule, one prompt, one model.

**A common weak answer**

"I added the rule, tried it, and Claude followed it." One run, no "before", no count. A second weak answer is "I check `/context` to see it loaded." That proves the file was loaded. It does not prove that behaviour changed.

---

## Question 3 — Claude keeps ignoring a rule that is in CLAUDE.md. Walk me through how you investigate.

**A strong answer contains**

- First, did the file load? Run `/context all` and look under "Memory files". A file in a subdirectory loads on demand and is not listed there. A file must be in the working directory or above it to load at launch.
- Second, is the line specific? Vague lines are followed less consistently. Rewrite it as something checkable.
- Third, is there a conflict? Files from every level are concatenated, not overridden. Run `/memory` to list every file that loads and read them together. A contradiction is resolved arbitrarily. `/doctor prompt-audit` reports contradictions on recent versions.
- Fourth, is the file too long? Longer files reduce adherence, and one line gets lost.
- For commit and pull request rules: built-in git guidance can compete with yours; the docs point to the `includeGitInstructions` and `attribution` settings.
- If the instruction was given only in conversation, it can be lost on `/compact`. The project-root CLAUDE.md is re-read from disk.
- If the rule can have no exceptions, stop tuning the wording and move it to a hook.
- Measuring before and after each change, so you know which change helped.

**A common weak answer**

"I'd make it stronger: put it at the top, in capitals, with IMPORTANT." The docs say this is unlikely to fix a missed line. The answer has no step that checks whether the file loaded and no search for a conflicting file.

---

## Question 4 — A large repository has one 600-line CLAUDE.md, and adherence is getting worse. What do you do?

**A strong answer contains**

- The diagnosis: the docs target under 200 lines per file. Longer files use more context and reduce adherence.
- Prune first. Apply the two questions to every line and delete what Claude can read from the code. `/doctor` proposes such trims.
- Then split by where a rule applies:
  - A path-scoped rule in `.claude/rules/` with `paths:` frontmatter loads only when Claude reads, writes or edits a matching file.
  - A CLAUDE.md in a subdirectory loads on demand when Claude touches a file in that folder.
- Imports (`@path`) organise a file but do not save context. An imported file loads together with the file that imports it.
- The trade-offs: on-demand content is not in context until a matching file is touched, and a subdirectory CLAUDE.md is not listed under "Memory files" in `/context all`.
- Rules without `paths` frontmatter load at launch, so moving text into such a rule changes nothing about context.
- Check for contradictions while you are in there.
- Measure a few key rules before and after the change.

**A common weak answer**

"I'd split it into several files and import them with `@` so the main file is short." The main file is shorter to read, but exactly the same text is in context at launch. The answer mistakes tidiness for a smaller context.

---

## Question 5 — The team has a rule: "the agent must never delete files under `data/`." Where does that rule go, and why?

**A strong answer contains**

- The distinction: prompts, CLAUDE.md and skills are non-deterministic, because the model decides. Hooks, deny rules and managed settings are deterministic, because the harness enforces them.
- A CLAUDE.md line makes a behaviour more likely. It works most of the time, not every time. That is not acceptable for an action that is costly if it happens once.
- So the rule goes in a deterministic control: a `PreToolUse` hook that blocks the action regardless of what Claude decides, or a deny rule.
- The CLAUDE.md line can stay as explanation, so Claude knows why and does not attempt the action in the first place. Written plainly, without capitals.
- The signal that you chose the wrong place: you keep adding emphasis to a line and it is still missed.
- The trade-off: a hook is code and more work to write; a deny rule only blocks and cannot explain a convention. CLAUDE.md is cheap and can explain, but cannot guarantee.
- A note on what you would not rely on: auto memory. Claude writes it, it stays on one machine, and only the start of `MEMORY.md` loads. It is not team policy.

**A common weak answer**

"In CLAUDE.md, at the top, clearly marked as critical." This treats the file as enforcement. A second weak answer is "in a hook, so we don't need CLAUDE.md at all", which throws away the cheap way to tell Claude the convention and gives no trade-off.

---

## Question 6 (added 2026-11) — In a session that has run for hours, Claude starts ignoring rules it followed at the start. What do you do?

**A strong answer contains**

- First, see what fills the window. `/context` shows what uses space. Every request sends the whole conversation, so a bloated session costs more and answers worse.
- Know what compaction keeps. The project-root CLAUDE.md, unscoped rules and auto memory are re-read from disk. Rules given only in chat can be lost, because the summary "keeps your requests and key code snippets, but detailed instructions from early in the conversation may be lost".
- Know the less obvious case. Nested subdirectory CLAUDE.md files and rules with `paths:` frontmatter were loaded on demand into message history, so compaction summarises them away until Claude touches a matching file again. The docs say to drop the frontmatter or move the rule to the project-root CLAUDE.md if it must persist.
- Choose the control by situation. Unrelated next task: `/clear`. Same task, heavy window: `/compact` with a focus, or a "Compact Instructions" section in CLAUDE.md. After two failed corrections: `/clear` and one better prompt.
- Anything that must never be lost goes in a deny rule or hook, not in chat.
- Measure it. A before and after probe, a few runs, recorded as counts, with the honest limit that it is a small test. A strong candidate uses the lab or exercise as the example.
- Candour about change: the docs say running out of context is rarely the problem with 1M-token windows, so compacting out of habit is not the answer. `/clear` between tasks still pays off.

**A common weak answer**

"I'd just remind it of the rule again, or run `/compact` more often." Re-typing the rule in chat puts it back into the one place that is lost on compaction, and compacting more often discards more detail. The answer never moves the rule to a file that is re-read from disk.

---

## Question 7 (added 2026-11) — Claude went down a wrong path and edited ten files. How do you recover, and what could still go wrong?

**A strong answer contains**

- Stop it first. `Esc` stops Claude mid-action and keeps everything up to that point.
- Check Git. Run `git status`, and commit or stash anything worth keeping before using a code restore.
- Use `/rewind` (or `Esc` twice on an empty prompt). Pick the message, then choose the action: Restore code and conversation, Restore conversation, Restore code, or a Summarize option. Say what each does.
- The limits: files changed only by Bash commands are not tracked, subagent edits and external edits are usually not restored, remote actions (databases, APIs, deployments) cannot be undone, and checkpoints are "not a replacement for version control".
- If you want to keep the original attempt and try another, branch (`/branch` or `claude --continue --fork-session`) instead of rewinding.
- If the conversation is polluted but the code is fine, rewind the conversation only, or summarise from that point, so the failed attempts leave the context.
- After two failed corrections, do not send a third. `/clear` and write one better prompt.
- A prevention note: a rule that matters belongs in a deny rule or hook, so the damage cannot happen again.

**A common weak answer**

"I'd press undo and it reverts everything." This treats rewind as version control. It ignores shell-made changes, other tools and remote systems, and it never mentions committing or stashing first.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own lab or exercise.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
