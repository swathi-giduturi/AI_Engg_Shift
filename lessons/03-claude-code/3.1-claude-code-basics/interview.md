# 3.1 Interview questions — Claude Code basics

Five questions (plus two added in 2026-11, questions 6 and 7) an interviewer may ask for an agent engineering role. They map to JD line R1 (design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK and the Claude API).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my textkit session the log showed ..." is stronger than a general statement.

---

## Question 1 — You type a request into Claude Code. Walk me through what happens until a file has changed and you trust the result.

*The interviewer may ask you to draw it.*

**A strong answer contains**

- Two components: a model that reasons and tools that act. Claude Code is the harness around the model. It provides the tools and manages the context.
- Three phases that blend and repeat: gather context, take action, verify results. This is the agentic loop.
- Tools named for each phase: `Read` and a search for gathering; `Edit` or `Write` for acting; `Bash` running the tests for verifying.
- The permission step: in Manual mode, `Edit`, `Write` and `Bash` ask first. `Read` does not.
- A checkpoint is taken before a file is edited.
- Each tool result goes back into the context, and the model decides the next step. If the check fails, the loop goes round again.
- The end is not Claude's report. It is you reading the evidence: the command that ran and its output, and the change itself.

**A common weak answer**

"It reads my code and writes the fix." This describes a text generator, not a loop. It names no tools, no permission step and no verification, and it ends at the edit as if an edit were a result.

---

## Question 2 — Claude Code tells you "Done, all tests pass." What do you do next?

**A strong answer contains**

- That sentence on its own tells you very little. You look in the transcript for the test command and its output.
- The better move is earlier: put the check in the request ("run the tests after, and keep going until they pass") and ask for "the command you ran and its output".
- A green run only counts if the tests touch the change. For a bug fix, ask for a failing test that reproduces the bug first.
- You run the same command yourself and read the change yourself. With Git, that is `git diff`.
- An example from your own work: the debug task, where two tests passed while the bug was still present.
- Stricter options exist beyond a prompt line: `/goal`, a `Stop` hook, `/code-review`. You know they exist and that a hook is enforced by the harness.

**A common weak answer**

"I'd trust it, it ran the tests." Or: "I'd ask it if it's sure." The first accepts a claim as evidence. The second asks the same source again and still has no command, no output and no independent check.

---

## Question 3 — Which built-in tools did Claude Code use in the last change you made with it? Why does it matter that you know their exact names?

**A strong answer contains**

- A concrete list from a real session, in order: for example `Read` on the source and test files, `Edit` on the source file, `Bash` running `python -m pytest`.
- Which of them asked for permission in the mode you were in.
- The platform detail: on macOS, Linux and WSL, `Glob` and `Grep` are not in the default tool set, so a search shows up as `Bash` running `grep` or `find`. On Windows they are present.
- Why names matter: they are the exact strings used in permission rules (`ToolName(specifier)`, such as `Bash(npm run *)`), subagent tool lists and hook matchers. A rule written for `Grep` would miss a search that ran through `Bash`.
- How you found out: by reading the tool-call lines and permission prompts in the transcript, not by guessing.
- A note that defaults move between versions, so you check on your own machine.

**A common weak answer**

"It uses things like file reading and a terminal." This gives categories, not names, and no session. A second weak answer lists `Grep` and `Glob` from memory for a Mac session, which shows the candidate read a table and never looked at a transcript.

---

## Question 4 — What are the risks of letting an agent edit files and run commands on your machine, and how do you limit them on day one?

**A strong answer contains**

- **Permission modes.** Manual asks before edits and commands. Accept edits lets edits through. Auto relies on a classifier. Plan proposes without editing source files. You choose the mode on purpose and can say what you give up with each.
- **Read before you approve.** In Manual mode the prompt is the review. Approving unread is the same as not having it.
- **Checkpoints are not a full undo.** They cover file changes only, are separate from Git, and cannot undo a database change, an API call or a deployment. So remote systems stay out of reach in early sessions.
- **Instructions are not enforcement.** A line in a prompt or in CLAUDE.md is followed at Claude's discretion. Hooks, deny rules and managed settings are enforced by the harness.
- **Credentials and billing.** An `ANTHROPIC_API_KEY` left in the shell can skip the login and move usage to API billing. Keys do not go in CLAUDE.md, prompts or launch scripts.
- **Review that does not depend on the tool.** A clean Git tree and `git diff`, and your own run of the tests.

**A common weak answer**

"You can always undo, it has checkpoints." This treats a file snapshot as a safety net for everything. A second weak answer is "I put the rules in CLAUDE.md", with no awareness that CLAUDE.md is not enforced.

---

## Question 5 — Describe your daily routine with Claude Code. What goes in CLAUDE.md, and what stays out?

**A strong answer contains**

- A sequence you can defend: start from a known state; activate the environment, then launch in the project folder; explore or plan first; ask for one small change with a check in the request; read the evidence; read the change yourself; commit yourself; `/clear` between unrelated tasks.
- Why activation comes before launch: each `Bash` command runs in a separate process, so an activation inside a session does not carry over.
- Why `/clear`: the context window fills, compaction is automatic, and early instructions can be lost. Lasting rules go in CLAUDE.md.
- CLAUDE.md holds only what Claude cannot find by reading the repository: the test, typecheck and lint commands, how to run one test file, misleading places, decisions not written in the repo. The test command is the most useful single line. Keep it under about 200 lines.
- What stays out: descriptions of what the code already shows, rules for one task, secrets, and rules that must never be broken (those need a hook).
- Honesty about the source: the order of the routine is a suggestion built from the docs' pieces, not an official procedure.

**A common weak answer**

"I just open it and tell it what I want; CLAUDE.md is where I put everything about the project." This shows no check, no review step and no session hygiene, and it describes a long CLAUDE.md that repeats the repository.

---

## Question 6 (added 2026-11) — A change touches several files and the approach is not settled. How do you work through it with Claude Code?

**A strong answer contains**

- A four-step shape, named as your own routine and not as an official docs procedure: explore, plan, code, commit.
- Explore: read-only questions, broad then narrow. A subagent can read files in its own context window and report a summary, which keeps your window clean.
- Plan: plan mode (`Shift+Tab`, `/plan`, or `--permission-mode plan`). Claude researches and proposes and does not edit source until you approve. You read the plan, edit it with `Ctrl+G` if needed, and choose "No, keep planning" until it is right. If you cannot yet say what you want, a brainstorm prompt that writes a `SPEC.md`, then a fresh session to build from it.
- Code: approve, ask for a small change with a pass/fail check, and ask for the command and its output.
- Commit: read the diff, consider `/code-review`, commit yourself, then `/clear`.
- Judgement on when to skip planning: tiny changes such as a rename or a one-line fix.
- A trap you know: at the approval prompt `Shift+Tab` approves the plan, so you press `Esc` first to leave. Plan mode can still run shell commands.
- An example from your own exercise, such as a plan you rejected and why.

**A common weak answer**

"I turn on plan mode and click approve." It treats approval as a formality, with no reading, no correction, no check and no review after the edit. A second weak answer claims the docs define "explore, plan, code, commit" as the official workflow.

---

## Question 7 (added 2026-11) — How do you choose and set an effort level, and what does it cost?

**A strong answer contains**

- What it is: effort controls how much the model thinks, through adaptive reasoning. The levels, in order, are `low`, `medium`, `high`, `xhigh` and `max`.
- Matching work to level: `medium` for everyday scoped feature work (the default on several current models); `high` for edge-case-heavy work such as a bug in code you did not write; `low` for fast back-and-forth; `max` only for hard unattended problems, and tested first because it can overthink.
- The cost: higher effort uses more time and tokens, and `/usage` shows where usage went. You say that your own low-versus-high comparison was one small sample, not a benchmark.
- How to set it: `/effort` (slider), `/effort <level>`, `--effort`, `CLAUDE_CODE_EFFORT_LEVEL`, `effortLevel` in settings, and `effort` in skill or subagent frontmatter. `/effort auto` clears your saved level.
- Precedence: environment variable, then a level picked in the session, then the flag, then settings, then the model default.
- Limits: not every model supports every level, and an unsupported level falls back. `effortLevel` does not accept `max`. `ultrathink` raises one turn without changing the session level, and phrases like "think hard" are not keywords.
- Honesty about the details: they move between versions, so you check your own machine.

**A common weak answer**

"I always set it to max to get the best results." This ignores cost and overthinking, and it cannot be saved in `effortLevel` anyway. A second weak answer is "I write 'think hard' in the prompt", which the docs say is not recognized.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own session.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
