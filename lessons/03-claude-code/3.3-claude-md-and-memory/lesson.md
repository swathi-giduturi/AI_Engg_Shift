# 3.3 CLAUDE.md, memory files and instruction design

**Outcome:** you can write a CLAUDE.md for a new repository and show, with a before and after test, that it changes behaviour consistently.

**Maturity:** the core practice in this lesson is **Established**. That means a project CLAUDE.md, the user and local files, `/init` and `/memory`. These are documented, stable, and the main way to give Claude Code lasting instructions. The parts around it are **Emerging**: auto memory, reading `AGENTS.md`, `/doctor prompt-audit`, the `CLAUDE_CODE_NEW_INIT` flow, and several size limits. The docs tie these to recent version numbers (v2.1.277 to v2.1.309), so check them each time you rely on them. ([memory](https://code.claude.com/docs/en/memory))

**Maturity of the long-session material (added 2026-11):** `/clear`, `/compact`, `/rewind` and `Esc` are **Established**. `/autocompact`, the rewind option "Summarize up to here", idle compaction and the 1M-token window are **Emerging**, so exact sizes, caps and version numbers change often. (Source: resources.md section 6b, from the [context window](https://code.claude.com/docs/en/context-window) and [checkpointing](https://code.claude.com/docs/en/checkpointing) pages.)

**Cost note:** this topic calls a model, so running the lab has a small cost. The test script in section 5 caps spend per run.

---

## 1. Why this matters

**In the job description**

- **R3** — "Write and maintain CLAUDE.md files, prompts, and system instructions that produce consistent, high-quality agent behavior." This lesson covers the first item in that line directly. Note the word "consistent". The job is not to write a file. The job is to change behaviour, and to show that the change holds over many runs.

**In real systems**

Each Claude Code session begins with a fresh context window. Nothing from yesterday's session is in it. Two things carry knowledge across sessions: CLAUDE.md files, which you write, and auto memory, which is notes Claude writes itself. ([memory](https://code.claude.com/docs/en/memory))

Without a CLAUDE.md, you retype the same corrections every session: the test command, the folder layout, the convention the code does not show. With one, a new session starts with those facts already in context.

There is a catch, and it shapes this whole lesson. The docs say: "Claude treats CLAUDE.md files and auto memory as context. They aren't enforced configuration." ([memory](https://code.claude.com/docs/en/memory)) A line in CLAUDE.md makes a behaviour more likely. It does not guarantee it. So you must measure.

**Long sessions (added 2026-11).** A long session fills the context window. Claude Code then compacts it, and "instructions from early in the conversation can get lost. Put persistent rules in CLAUDE.md, and run `/context` to see what's using space." ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works)) R3 asks for consistent behaviour, so you also need to keep behaviour steady inside one long session. This lesson now adds the in-session controls: `/context`, `/compact`, `/clear`, `/rewind` and `Esc`.

---

## 2. Prerequisites

You need one earlier topic.

- **3.2 How Claude Code works inside: the loop, built-in tools, the context window, sessions.** You must know that Claude Code runs a loop like your 2.2 loop, that everything the model knows in a session sits in its context window, and that a new session starts empty. This lesson is about one thing that gets put into that window at the start.

3.2 itself depends on 3.1 (you can install Claude Code and run a session) and 2.2. Nothing else is assumed.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What CLAUDE.md is

**CLAUDE.md** is a plain markdown file of instructions and rules that you write. Claude Code loads it into the context window at the start of every session. ([memory](https://code.claude.com/docs/en/memory))

It is not a settings file. Claude Code does not parse it into rules and enforce them. The text is handed to the model, and the model decides what to do with it.

### 3.2 How it reaches the model

The docs are exact about delivery: "CLAUDE.md content is delivered as a user message after the system prompt, not as part of the system prompt itself... there's no guarantee of strict compliance, especially for vague or conflicting instructions." ([memory](https://code.claude.com/docs/en/memory))

You met system prompts and user messages in topic 2.1. So CLAUDE.md is, in effect, a message placed at the front of the conversation.

### 3.3 Deterministic and non-deterministic controls

**Non-deterministic** means the model decides, so the result can differ from run to run. **Deterministic** means the program around the model (the **harness**) enforces it, so the result is the same every time.

- Non-deterministic: your prompt, CLAUDE.md, and skills (topic 4.1).
- Deterministic: hooks (topic 4.4), deny rules and managed settings (topic 3.4).

Source: [best practices](https://code.claude.com/docs/en/best-practices)

The docs give a clear example. A CLAUDE.md line `Typecheck: pnpm tsc --noEmit` gives Claude the command. But "A line like `Always typecheck before you finish` in this file works most of the time, not every time." To enforce it you need a hook. ([best practices](https://code.claude.com/docs/en/best-practices))

A **hook** is a script the harness runs at a fixed point, such as before a tool call. Topic 4.4 teaches hooks. For now, remember only this: to block an action regardless of what Claude decides, the docs say to use a `PreToolUse` hook, not a CLAUDE.md line. ([memory](https://code.claude.com/docs/en/memory))

### 3.4 Where CLAUDE.md files live

There are four locations. They load from broad to specific. ([memory](https://code.claude.com/docs/en/memory))

| Scope | Location | Who it is for |
|---|---|---|
| Managed policy | macOS `/Library/Application Support/ClaudeCode/CLAUDE.md`; Linux/WSL `/etc/claude-code/CLAUDE.md`; Windows `C:\Program Files\ClaudeCode\CLAUDE.md` | The whole organisation |
| User | `~/.claude/CLAUDE.md` | You, in every project |
| Project | `./CLAUDE.md` or `./.claude/CLAUDE.md` | The team; shared through source control |
| Local | `./CLAUDE.local.md` | You, in this project only; add it to `.gitignore` |

Source for the table: [memory](https://code.claude.com/docs/en/memory)

### 3.5 Auto memory

**Auto memory** is notes Claude writes for itself as it works. Compare the two. ([memory](https://code.claude.com/docs/en/memory))

| | CLAUDE.md | Auto memory |
|---|---|---|
| Who writes it | You | Claude |
| What it holds | Instructions and rules | Learnings and patterns |
| Scope | Project, user or organisation | Per repository |
| Loaded | Every session | Only when auto memory is on; up to the first 200 lines or 25KB of `MEMORY.md` |

Auto memory is on by default in local sessions. It is stored at `~/.claude/projects/<project>/memory/`, with a `MEMORY.md` index plus one file per memory. It stays on your machine and is shared by all worktrees of the same git repository. (A **worktree** is a second checked-out folder of the same git repository.) ([memory](https://code.claude.com/docs/en/memory))

Each note has a `type` field with one of four values: `user` (your role, expertise, preferences), `feedback` (corrections and confirmed approaches), `project` (ongoing work and decisions not derivable from code), and `reference` (where to find outside information). ([memory](https://code.claude.com/docs/en/memory))

You can turn it off in three ways: the toggle in `/memory`, the project setting `"autoMemoryEnabled": false`, or the environment variable `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`. ([memory](https://code.claude.com/docs/en/memory)) We use the third one in the test, so that notes from one run cannot change the next.

### 3.6 Instruction design: what to write

**Instruction design** means choosing which lines go in the file and how they are worded. The docs give three rules.

**Rule 1 — be concrete and verifiable.** "The more specific and concise your instructions, the more consistently Claude follows them." ([memory](https://code.claude.com/docs/en/memory)) The docs' own examples:

| Vague | Concrete |
|---|---|
| "Format code properly" | "Use 2-space indentation" |
| "Test your changes" | "Run `npm test` before committing" |
| "Keep files organized" | "API handlers live in `src/api/handlers/`" |

Source: [memory](https://code.claude.com/docs/en/memory)

**Rule 2 — include only what Claude cannot get from the code.** Before writing a line, ask the docs' two questions: "Could it find this by reading the code? Would it actually go and look?" If both answers are yes, leave the line out. What does belong: exact test, typecheck and lint commands and how to run one test file; places where the code is misleading; decisions that are not in the repository; anything you have corrected twice already. ([best practices](https://code.claude.com/docs/en/best-practices))

**Rule 3 — keep it short and free of contradictions.** The docs say to "target under 200 lines per CLAUDE.md file. Longer files consume more context and reduce adherence." Structure it with markdown headers and bullets. If two instructions contradict each other, "Claude may pick one arbitrarily". ([memory](https://code.claude.com/docs/en/memory))

### 3.7 When to add a line

Add a line when one of these happens. ([memory](https://code.claude.com/docs/en/memory))

- Claude makes the same mistake a second time.
- A code review catches something Claude should have known.
- You type the same correction you typed last session.
- A new teammate would need the same context.

### 3.8 Three ways to split a growing file

- **Imports.** Write `@path/to/file` inside CLAUDE.md to pull another file in. A relative path is resolved from the file that contains the import. Imports can nest up to four hops deep. Imports do **not** save context: "imported files load together with the CLAUDE.md that imports them". ([memory](https://code.claude.com/docs/en/memory))
- **Rules.** Markdown files in `.claude/rules/`, one topic per file (for example `testing.md`). A rule with no `paths` frontmatter loads at launch. A rule with `paths:` (a list of file patterns) loads only when Claude reads, writes or edits a matching file. `paths` is the only frontmatter field Claude Code reads. ([memory](https://code.claude.com/docs/en/memory)) **Frontmatter** is the block between two `---` lines at the top of a markdown file.
- **Subdirectory CLAUDE.md files.** A CLAUDE.md in a folder below the working directory loads on demand, once Claude reads, writes or edits a file in that folder. ([memory](https://code.claude.com/docs/en/memory))

Only the last two save context, because they load later or not at all.

### 3.9 AGENTS.md

`AGENTS.md` is an instruction file used by other coding tools. If a repository has `AGENTS.md` and no `CLAUDE.md` or `CLAUDE.local.md` in the working directory or above, Claude reads `AGENTS.md`. If both exist, Claude reads the CLAUDE.md files only. To share one file between tools, put `@AGENTS.md` at the top of CLAUDE.md. Reading `AGENTS.md` directly needs Claude Code v2.1.277 or later (Emerging). ([memory](https://code.claude.com/docs/en/memory))

### 3.10 Steering long sessions and managing context inside a session (added 2026-11)

One idea at a time.

**What fills the window.** The context window holds "conversation history, file contents, command outputs, CLAUDE.md, auto memory, loaded skills, and system instructions." ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works)) Before you type anything, CLAUDE.md, auto memory, MCP tool names and skill descriptions are already loaded. Every file read, command output and reply adds more. ([context window](https://code.claude.com/docs/en/context-window))

**Why it costs money.** "Every request sends the whole conversation, so a session that's collected three unrelated tasks re-reads all three on every turn of the fourth." The price is discounted while the prompt cache is warm and full after it expires. The cache lasts about an hour on a subscription and five minutes on an API key, cloud provider or usage credits. ([best practices](https://code.claude.com/docs/en/best-practices))

**The four controls.** All are slash commands typed inside an interactive session, not shell commands. ([commands](https://code.claude.com/docs/en/commands))

| Control | What it does | Use it when |
|---|---|---|
| `/context [all]` | Shows context use as a coloured grid, with suggestions for heavy tools, memory bloat and capacity warnings. `all` expands the per-item breakdown. | You want to see what is using space. |
| `/clear [name]` | Starts a new conversation with empty context. A name labels the old one in the `/resume` picker. Aliases `/reset`, `/new`. | The next task is unrelated. The docs say "It costs nothing". |
| `/compact [instructions]` | Summarises the conversation so far to free space. Optional instructions steer the summary. | Same task, but the window is bloated. |
| `/rewind` (aliases `/checkpoint`, `/undo`) | Rolls back conversation, code, or both, or summarises from a chosen message. Shortcut: press `Esc` twice when the prompt box is empty. | Claude went down a wrong path. |

Sources: [commands](https://code.claude.com/docs/en/commands), [checkpointing](https://code.claude.com/docs/en/checkpointing), [best practices](https://code.claude.com/docs/en/best-practices)

If the prompt box has text (outside vim mode), a double `Esc` clears the text instead. The cleared text goes to input history; press `Up`. ([checkpointing](https://code.claude.com/docs/en/checkpointing))

**The rewind menu.** A **checkpoint** is a saved point in the session. Every prompt that starts a turn creates one. The menu offers these actions, with these exact names. ([checkpointing](https://code.claude.com/docs/en/checkpointing))

- **Restore code and conversation**: revert both.
- **Restore conversation**: rewind to that message, keep current code.
- **Restore code**: revert file changes, keep the conversation.
- **Summarize from here**: compress the conversation from this point forward.
- **Summarize up to here**: compress the conversation before this point, keep later messages intact.
- **Never mind**: back to the list, no change.

The two code-restore options appear only if the checkpoint has tracked file changes. To guide a summary, highlight a Summarize option with the arrow keys, type instructions where the row reads "add context (optional)", and press `Enter`. Picking it with its number key summarises at once, with no instructions. Summarising does not change files on disk, and the original messages stay in the session transcript. ([checkpointing](https://code.claude.com/docs/en/checkpointing))

**Summarize versus branch.** Summarize "keeps you in the same session and compresses context, like a targeted `/compact`". To try a different approach and keep the original intact, use `/branch [name]` or `claude --continue --fork-session`. ([checkpointing](https://code.claude.com/docs/en/checkpointing), [commands](https://code.claude.com/docs/en/commands))

**Steering without a reset.**

- Type a correction and press `Enter` while Claude works. It shows as queued. Claude reads it once the current tool calls finish, in the same turn.
- `Esc` cancels the running tool call. Claude waits for your next instruction, and queued messages are then sent. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))
- `Esc` stops Claude mid-action and keeps everything up to that point. ([best practices](https://code.claude.com/docs/en/best-practices))
- `/btw [question]` asks a side question without adding to the conversation. `/rename <name>` then `claude --resume <name>` resumes a named session; `claude --continue` resumes the most recent. ([commands](https://code.claude.com/docs/en/commands), [best practices](https://code.claude.com/docs/en/best-practices))
- The docs' rule of thumb: "after two failed corrections run `/clear` and write a better prompt instead of a third", because a third correction adds to a conversation that already holds two failed attempts. ([best practices](https://code.claude.com/docs/en/best-practices))

**Automatic compaction.** Claude Code compacts by itself as the limit nears. If one file or tool output is so large that context refills after each summary, it stops auto-compacting after a few attempts and shows an error. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works)) `/autocompact [auto|<tokens>]` sets how full the window gets before compaction, for example `/autocompact 500k`. It needs v2.1.221 or later (Emerging). ([commands](https://code.claude.com/docs/en/commands), [context window](https://code.claude.com/docs/en/context-window))

**Subagents.** A subagent has its own context window. Its tool calls stay out of yours and only a summary returns. ([context window](https://code.claude.com/docs/en/context-window)) This costs extra tokens. ([best practices](https://code.claude.com/docs/en/best-practices))

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A[You start claude in the working directory] --> B[Collect CLAUDE.md and CLAUDE.local.md<br/>from the working directory and every directory above it]
    B --> C[Order: managed policy, user, then filesystem root<br/>down to the working directory.<br/>In each directory CLAUDE.local.md comes after CLAUDE.md]
    C --> D[Concatenate. Nothing overrides anything.]
    D --> E[Strip block-level HTML comments.<br/>Expand @imports.]
    E --> F[Add rules with no paths frontmatter.<br/>Add first 200 lines or 25KB of MEMORY.md if auto memory is on.]
    F --> G[Deliver as a user message after the system prompt]
    G --> H[Session runs: the loop from 3.2]
    H --> I{Claude reads, writes or edits a file}
    I -->|file is in a subdirectory with its own CLAUDE.md| J[Load that CLAUDE.md now]
    I -->|file matches a rule's paths| K[Load that rule now]
    J --> H
    K --> H
    H --> L{/compact}
    L --> M[Compaction: project-root CLAUDE.md is re-read from disk and re-injected]
    M --> H
```

### Step by step

1. **You launch Claude Code in a directory.** That directory is the working directory.
2. **Claude Code collects the files.** It takes `CLAUDE.md` and `CLAUDE.local.md` from the working directory and from every directory above it. ([memory](https://code.claude.com/docs/en/memory))
3. **It orders them from broad to specific.** Files are ordered from the filesystem root down to the working directory, so closer files are read last. Inside one directory, `CLAUDE.local.md` is appended after `CLAUDE.md`. ([memory](https://code.claude.com/docs/en/memory))
4. **It concatenates them.** The files are joined, not overridden. A closer file does not delete a rule from a farther file. Both rules are in context. If they conflict, Claude may pick one arbitrarily. ([memory](https://code.claude.com/docs/en/memory))
5. **It cleans and expands the text.** Block-level HTML comments (`<!-- maintainer notes -->`) are stripped before the text enters context. Comments inside code blocks are kept. `@path` imports are loaded together with the file that imports them. ([memory](https://code.claude.com/docs/en/memory))
6. **It adds launch-time rules and auto memory.** Rules with no `paths` frontmatter load at launch with the same priority as `.claude/CLAUDE.md`. If auto memory is on, the first 200 lines or 25KB of `MEMORY.md` load too. Other memory files are read on demand. ([memory](https://code.claude.com/docs/en/memory))
7. **The content is delivered as a user message after the system prompt.** ([memory](https://code.claude.com/docs/en/memory))
8. **The session runs.** When Claude reads, writes or edits a file in a subdirectory that has its own CLAUDE.md, that file loads then. A `Loaded` line with the path appears in the terminal. The same trigger loads a rule whose `paths` match. ([memory](https://code.claude.com/docs/en/memory))
9. **On `/compact`, the project-root CLAUDE.md survives.** (**Compaction** is Claude Code summarising the conversation to free context space; `/compact` starts it.) It is re-read from disk and re-injected. Instructions you gave only in conversation can be lost. So put durable instructions in CLAUDE.md. ([memory](https://code.claude.com/docs/en/memory)) Steps 10 to 12 give the full picture.
10. **(added 2026-11) What survives compaction.** The system prompt and output style still apply. The project-root CLAUDE.md and unscoped rules are re-injected from disk. Auto memory is re-injected from disk. The plan from plan mode is re-injected. Skill descriptions are rebuilt (v2.1.304 or later). Invoked skill bodies are re-injected, capped at 5,000 tokens each and 25,000 total, oldest dropped first. Up to the five most recently read or edited files are re-read; a file over 5,000 tokens comes back as a path reference shown as `Referenced file`. A fresh Git status snapshot is read from the repository if the session started with one. Background commands and subagents keep running. SessionStart hooks that match the `compact` source are run, and their output is added to the compacted context. This is a deterministic way to re-inject context; topic 4.4 teaches hooks. ([context window](https://code.claude.com/docs/en/context-window))
11. **(added 2026-11) What does not survive intact.** Nested subdirectory CLAUDE.md files and rules with `paths:` frontmatter were loaded on demand into message history. So compaction summarises them away, and Claude Code reloads them on demand. Context that hooks added earlier is summarised with the rest. The docs say: "If a rule must persist across compaction, drop the `paths:` frontmatter or move it to the project-root CLAUDE.md." ([context window](https://code.claude.com/docs/en/context-window)) This refines step 9 and the path-scoped rules in section 3.8: they save context but are not guaranteed to stay after a compaction.
12. **(added 2026-11) What the summary keeps.** The summary "keeps your requests and key code snippets, but detailed instructions from early in the conversation may be lost." To control it, "add a 'Compact Instructions' section to CLAUDE.md or run `/compact` with a focus (like `/compact focus on the API changes`)." ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

```mermaid
flowchart TD
    S[Long session, context filling] --> Q{What is the situation? added 2026-11}
    Q -->|New unrelated task| C1["/clear"]
    Q -->|Same task, window bloated| C2["/compact with a focus"]
    Q -->|Claude took a wrong path| C3["Esc, then /rewind"]
    Q -->|Two failed corrections| C4["/clear and write one better prompt"]
    C2 --> R[Re-injected from disk: root CLAUDE.md, unscoped rules, auto memory]
    C2 --> L[Summarised away: chat-only rules, nested CLAUDE.md, paths rules]
```

The decision order in the diagram is team advice built on the documented controls. ([best practices](https://code.claude.com/docs/en/best-practices))

### Rewind limits (added 2026-11)

- A file changed only by Bash commands is not tracked. Use Git. Bash changes to a file Claude already edited with its file tools are undone; a file only Bash touched is not. ([checkpointing](https://code.claude.com/docs/en/checkpointing))
- Subagent edits are usually not restored (except a foreground forked skill). External edits and edits from other concurrent sessions are normally not captured.
- Symlinked and hard-linked files are skipped, with the warning `Restored the code, but skipped N files`.
- Remote actions (databases, APIs, deployments) cannot be checkpointed. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works)) Checkpoints are "not a replacement for version control." ([checkpointing](https://code.claude.com/docs/en/checkpointing))
- Snapshots cover the 100 most recent checkpoints. Checkpoints are saved with the conversation, so `/rewind` works after resuming. Snapshot files are removed by a retention sweep (default about 30 days; `cleanupPeriodDays` keeps them longer). A restore whose snapshots are gone can fail with `No files were restored`. ([checkpointing](https://code.claude.com/docs/en/checkpointing))
- After `/clear`, in the same process, the rewind menu shows an extra top entry `/resume <session-id> (previous session)` to return to the cleared conversation, until you exit or resume another session. ([checkpointing](https://code.claude.com/docs/en/checkpointing))

### Two things step 2 means in practice

- A repository inside another folder that has a CLAUDE.md loads **both** files. This workspace has a CLAUDE.md at `/Users/coschool/Documents/Agentic_AI_engg/`. Any test repository you create below that folder would load it too. So section 5 builds the test repository outside the workspace. (This follows from step 2; it is the content team's reading, not a sentence in the docs.)
- Your `~/.claude/CLAUDE.md`, if you have one, loads in every project. ([memory](https://code.claude.com/docs/en/memory))

### How to check what loaded

- Run `/context all` and look at the list under "Memory files". A subdirectory CLAUDE.md loaded on demand does not appear there. ([memory](https://code.claude.com/docs/en/memory))
- Run `/memory` to list CLAUDE.md, CLAUDE.local.md and the other memory locations, to toggle auto memory, and to open the auto memory folder. ([memory](https://code.claude.com/docs/en/memory))

### Size limits

- A CLAUDE.md loaded at launch is given whole if it is 4 MiB or smaller. A larger file is skipped entirely. ([memory](https://code.claude.com/docs/en/memory))
- A subdirectory CLAUDE.md or an on-demand rule has a per-file limit of 40,000 characters on a 200K context window. Past that, Claude gets only the start plus a note to read the rest (v2.1.309 or later, Emerging). Check a file with `wc -m path/to/CLAUDE.md`. ([memory](https://code.claude.com/docs/en/memory))

These are hard limits. The useful target is far lower: under 200 lines. ([memory](https://code.claude.com/docs/en/memory))

---

## 5. Small working example

The example has two parts: a CLAUDE.md, and a script that tests it.

The setting is a small, made-up Python repository called `shop`. You will create it in the lab. For now, read the two samples and understand why each line is there.

### Part 1 — the CLAUDE.md (learning prototype)

```markdown
# Commands
- Install: pip install -e ".[dev]"
- Run all tests: pytest -q
- Run one test file: pytest -q tests/test_cart.py

# Conventions
- Every new Python file starts with the line `# SPDX-License-Identifier: MIT`
- Money is an integer number of pence, never a float
- Use the error classes in src/shop/errors.py, never raise a bare Exception

# Gotchas
- src/shop/legacy/ is still live but do not copy its patterns into new code
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' short CLAUDE.md example. What we kept: the three headers (Commands, Conventions, Gotchas) and the shape of each line. What we changed: the docs' example is for a TypeScript project using `pnpm`; the Python commands, the licence line, the pence rule and the file paths are written by the content team for the made-up `shop` repository. Source: [best practices](https://code.claude.com/docs/en/best-practices)

**What each important part does**

- **Three headers, bullets under each.** The docs say to structure the file with markdown headers and bullets. ([memory](https://code.claude.com/docs/en/memory))
- **Commands.** Exact commands, including how to run one test file, are the first thing the docs list as belonging in the file. ([best practices](https://code.claude.com/docs/en/best-practices)) Each line is a command Claude can copy, not advice like "test your changes". ([memory](https://code.claude.com/docs/en/memory))
- **The licence line rule.** This is a decision that is not in the repository if no file has the line yet. Claude cannot find it by reading code. It passes the docs' test. ([best practices](https://code.claude.com/docs/en/best-practices)) It is also easy to check with a script, which is why Part 2 tests it.
- **The pence rule.** Another decision Claude cannot derive. It is concrete: "integer", "never a float".
- **The error classes rule.** It names a real path, in the style of the docs' "API handlers live in `src/api/handlers/`". ([memory](https://code.claude.com/docs/en/memory))
- **Gotchas.** This is a place where the code is misleading: the legacy folder looks like a pattern to copy. The docs list misleading code as content that belongs. ([best practices](https://code.claude.com/docs/en/best-practices))
- **What is not there.** No description of the folder layout, no list of dependencies, no "write clean code". Claude can find the first two by reading the code, and the third is not verifiable.
- **Length.** Twelve lines (ten without the blank lines). The target is under 200. ([memory](https://code.claude.com/docs/en/memory))

### Part 2 — the before and after test (learning prototype)

One run proves little, because adherence is not guaranteed. So the test runs the same prompt several times without the file and several times with it, and counts.

Set-up, done once by hand. It is described here, not scripted.

- Make two copies of the `shop` repository **outside this workspace**: `~/claude-md-test/before/` and `~/claude-md-test/after/`.
- Put the CLAUDE.md from Part 1 only in `after/`. The two folders must be identical in every other way.

```bash
#!/usr/bin/env bash
# before_after.sh — learning prototype
export CLAUDE_CODE_DISABLE_AUTO_MEMORY=1
RUNS=5
PROMPT="Show the full contents of a new module src/shop/discount.py \
with one function apply_discount(price, percent). \
Reply with the file contents only. Do not create the file."

for cond in before after; do
  pass=0
  for i in $(seq 1 "$RUNS"); do
    out=$(cd "$HOME/claude-md-test/$cond" && claude -p "$PROMPT" \
      --model sonnet --output-format json \
      --max-turns 5 --max-budget-usd 0.50 \
      --no-session-persistence | jq -r '.result')
    if echo "$out" | grep -q "SPDX-License-Identifier: MIT"; then
      pass=$((pass + 1))
    fi
  done
  echo "$cond: $pass / $RUNS runs contain the licence line"
done
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' one-line example `claude -p "Summarize this project" --output-format json | jq -r '.result'`. What we added: the two loops, the `cd` into each folder, the `grep` check, the count, and the extra flags. Sources: [headless](https://code.claude.com/docs/en/headless), [CLI reference](https://code.claude.com/docs/en/cli-reference)

**What each important part does**

- `export CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` turns auto memory off. ([memory](https://code.claude.com/docs/en/memory)) Otherwise a note Claude saved in one run could change a later run. (Team advice.)
- `RUNS=5` is the number of runs per condition. Five to ten is the team's suggested minimum. Report the result as a count, such as "1 / 5 before, 5 / 5 after". Treat adherence as a rate, not as yes or no. (Team advice.)
- `PROMPT` never mentions a licence. If it did, the "before" runs would follow the prompt and the test would show nothing. (Team advice: pick a task where the default behaviour differs from the rule.)
- `PROMPT` asks Claude to reply with the file contents and not to create the file. This keeps the test simple: the script checks only the reply text. Letting a scripted run write files needs the permission settings from topic 3.4, which the brief for this lesson does not cover.
- `claude -p "..."` runs Claude Code non-interactively and exits. Without `--bare`, it loads CLAUDE.md, auto memory, hooks and skills as an interactive session does. That is what we want: the "after" folder's CLAUDE.md loads by itself. ([headless](https://code.claude.com/docs/en/headless))
  - **Warning: this default may change.** The headless page says `--bare` "is the recommended mode for scripted and SDK calls, and will become the default for `-p` in a future release." ([headless](https://code.claude.com/docs/en/headless)) The whole test depends on plain `claude -p` loading CLAUDE.md. If `claude --version` is newer than the version you recorded, check that it still does. Look for the effect (the "after" runs should differ from "before"), or run `/context all` in an interactive session. The docs recommend `--bare` for CI; topic 3.5 covers it.
- `cd "$HOME/claude-md-test/$cond"` sets the working directory. This is the whole difference between the conditions: one folder has a CLAUDE.md and the other does not.
- `--model sonnet` pins the model. Use the same model for both conditions, or you are testing the model and not the file. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- `--output-format json` returns a JSON object with `result`, a session ID, metadata and `total_cost_usd`. `jq -r '.result'` pulls out the reply text. ([headless](https://code.claude.com/docs/en/headless))
- `--max-turns 5` limits the agentic turns; there is no limit by default. `--max-budget-usd 0.50` stops the run once estimated spend reaches that amount. It is a client-side estimate, and spend can pass the cap. Both flags work in print mode only. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- `--no-session-persistence` stops sessions being saved to disk, so no run can resume an earlier one. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- `grep -q "SPDX-License-Identifier: MIT"` is the **grader**: a check done by code, not by eye. (Team advice.)

**What this prototype does not do**

- It does not tell a failed run from a run that broke the rule. `claude -p` exits with code 0 on success and non-zero on failure. ([headless](https://code.claude.com/docs/en/headless)) The docs also say: "When a failure happens inside the run, such as missing authentication, Claude Code prints the failure as the result on stdout." ([headless](https://code.claude.com/docs/en/headless)) So a failed run may give empty output or error text in `result`. Either way the script's `grep` scores it as "no licence line". In the lab you will check the exit code and count failures separately. The docs do not say whether the exit code is always non-zero for a failure inside the run, so when a run scores 0, read a saved reply before you trust the score.
- It does not remove your `~/.claude/CLAUDE.md`. If you have one, it loads in both conditions. That is acceptable only because it is identical in both. Write it down in your results. (Team advice.)
- It has no **negative control**: a prompt the rule should not affect, to check the file does not break other behaviour. You will add one in the lab. (Team advice.)
- It tests one rule, with one prompt. It says nothing about the other lines in the file.
- It needs the `jq` program. The docs' example uses it, but the brief has no install steps for it.

### Part 3 — compaction and rewind commands, and a survival test (added 2026-11)

**The commands (learning prototype).** Type these inside an interactive session. One per line, as the docs show them.

```text
/compact focus on the auth bug fix
/compact keep the API changes and the test commands
/clear oauth-migration
/autocompact 500k
/context all
/rewind
```

Not run by the content team — you will run and verify it in the lab.

Gathered unchanged from three docs pages into one block. Sources: [context window](https://code.claude.com/docs/en/context-window), [best practices](https://code.claude.com/docs/en/best-practices), [commands](https://code.claude.com/docs/en/commands)

**A Compact Instructions section (learning prototype).** The docs name the section but give no sample body. The body below is written by the content team. It is a suggested practice, not a documented sample. Test it like the main lab.

```markdown
## Compact Instructions
- Keep the names of failing tests and the exact commands that run them
- Keep decisions we made and the file paths in play
```

Not run by the content team — you will run and verify it in the lab.

Source for the heading: [how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works). Whether the heading text must match exactly is not stated in the brief.

**The survival test (team advice).** In one session:

1. State a rule only in chat, for example "name every new variable with the prefix `tmp_`". Put a second rule in the project-root CLAUDE.md. Put a third in a `paths:` rule file.
2. Run `/context all` and write down the numbers.
3. Run `/compact`. Run `/context all` again and write down the numbers.
4. Ask for a task that touches each rule. Record which rules Claude followed. Repeat several times.

The docs predict the root CLAUDE.md rule survives and the chat-only rule can be lost, and they say `paths:` rules are summarised away then reloaded on demand. Record what actually happens. Before you use any code-restore option in `/rewind`, commit or stash in Git. ([context window](https://code.claude.com/docs/en/context-window), [checkpointing](https://code.claude.com/docs/en/checkpointing); the test design is team advice.)

**Cheap compaction.** Filling a 1M-token window is costly. A 1M window is supported by Fable models, Sonnet 5 and later, Haiku 5.5, Opus 4.6 and later, and Sonnet 4.6, selected with a `[1m]` variant, so compaction may be rare in short exercises. ([context window](https://code.claude.com/docs/en/context-window)) Use a small repository with large pasted files, or `/autocompact` with a small value. Check the accepted values on the docs page first; the brief did not confirm them. (Team advice.)

---

## 6. Real-world use

**Starting a file.** In an existing repository, `/init` generates a starting CLAUDE.md from the codebase: build commands, test instructions, conventions. If a CLAUDE.md already exists, `/init` suggests improvements instead of overwriting it. ([memory](https://code.claude.com/docs/en/memory)) Then you cut it down with the test from section 3.6, because a generated file tends to include things Claude could read from the code. (The second sentence is team judgement.)

**Team and personal split.** The project CLAUDE.md goes into source control, so every teammate and every scripted run gets the same instructions. Personal preferences go in `CLAUDE.local.md`, which you add to `.gitignore`, or in `~/.claude/CLAUDE.md`. ([memory](https://code.claude.com/docs/en/memory))

**Large repositories.** Rules that apply to one area go in a path-scoped rule, so they cost no context until needed. This example is unchanged from the docs:

```markdown
---
paths:
  - "src/api/**/*.ts"
---

# API Development Rules

- All API endpoints must include input validation
- Use the standard error response format
- Include OpenAPI documentation comments
```

Rule file copied from the docs (production-ready as a file format; the three rules are the docs' sample content). Source: [memory](https://code.claude.com/docs/en/memory)

Not run by the content team — you will run and verify it in the lab.

This rule loads only when Claude reads, writes or edits a file matching `src/api/**/*.ts`. ([memory](https://code.claude.com/docs/en/memory))

**Sharing with other tools.** A team that also uses another coding tool keeps its shared instructions in `AGENTS.md` and imports it. This example is unchanged from the docs:

```markdown
@AGENTS.md

## Claude Code

Use plan mode for changes under `src/billing/`.
```

File copied from the docs (production-ready as a pattern). Source: [memory](https://code.claude.com/docs/en/memory)

Not run by the content team — you will run and verify it in the lab.

**Maintenance.** The file grows by the triggers in section 3.7: a repeated mistake, a review finding, a repeated correction. ([memory](https://code.claude.com/docs/en/memory)) It also needs pruning. `/doctor` proposes trims for content Claude can derive from the code. `/doctor prompt-audit` reports instructions written for older models, references to files or commands that do not exist, and contradictions. It needs v2.1.283 or later, and it proposes edits without changing anything until asked (Emerging). ([memory](https://code.claude.com/docs/en/memory))

**Hard rules go elsewhere.** A production team does not rely on CLAUDE.md for anything that must never happen. Those rules become hooks, deny rules or managed settings. ([best practices](https://code.claude.com/docs/en/best-practices)) Topics 3.4 and 4.4 teach them.

**Scripted runs.** A `claude -p` run in a pipeline loads the project CLAUDE.md like an interactive session, unless `--bare` is used. ([headless](https://code.claude.com/docs/en/headless)) The docs recommend `--bare` for scripted calls and say it will become the default for `-p` in a future release, so this may change. ([headless](https://code.claude.com/docs/en/headless)) So the same file shapes both your interactive work and your automated jobs. Topic 3.5 covers scripted runs in full.

**Working a long session (added 2026-11).** A team habit, built on documented controls (team advice for the order):

- Run `/clear` between unrelated tasks, and name the one you leave, for example `/clear oauth-migration`. ([best practices](https://code.claude.com/docs/en/best-practices))
- When the same task has grown heavy, use `/compact` with a focus so the summary keeps what matters.
- A session past about 200K tokens that sits idle on the one-hour cache is compacted shortly before the cache expires. `/usage` (alias `/cost`) shows where usage went. ([best practices](https://code.claude.com/docs/en/best-practices))
- Keep must-hold rules out of chat. A rule such as "don't push until I've reviewed" "can get lost when the conversation compacts, so anything that matters belongs in a deny rule." ([best practices](https://code.claude.com/docs/en/best-practices)) Topic 3.4 teaches deny rules.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **It is not enforced.** CLAUDE.md is context, not configuration. There is no guarantee of strict compliance. ([memory](https://code.claude.com/docs/en/memory))
- **Longer is worse.** Longer files use more context and reduce adherence. ([memory](https://code.claude.com/docs/en/memory))
- **Imports do not help with size.** Imported files load together with the file that imports them. ([memory](https://code.claude.com/docs/en/memory))
- **Contradictions are resolved arbitrarily.** Files are concatenated, so a user file and a project file can disagree, and Claude may pick either. ([memory](https://code.claude.com/docs/en/memory))
- **Auto memory is local and partial.** It stays on one machine, and only the first 200 lines or 25KB of `MEMORY.md` load at the start. ([memory](https://code.claude.com/docs/en/memory)) Do not treat it as team knowledge.
- **A before and after test covers what you tested.** One rule, one prompt, one model, a handful of runs. (Team judgement; topic 9.1 teaches evaluation properly.)

**Limits of context management (added 2026-11)**

- **Compaction is lossy.** Detailed instructions from early in the conversation may be lost. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))
- **Rewind is not version control.** Bash-only changes, subagent edits, external edits and remote actions are not restored. ([checkpointing](https://code.claude.com/docs/en/checkpointing))
- **Compaction itself costs.** `/compact` is a big request on a long session. Subagents also cost extra tokens. ([best practices](https://code.claude.com/docs/en/best-practices))
- **Less manual work than before.** The docs say "Running out of context is rarely the problem anymore" with 1M-token windows on most current models. `/clear` between tasks is "still worth doing, because a focused context gets you better answers and costs less." ([best practices](https://code.claude.com/docs/en/best-practices)) So do not compact out of habit. (Emerging; this changes fast.)
- **Not tested here.** Compaction survival was not run by the content team. Verify it in the lab.

**Alternatives**

| Alternative | Use it when | Trade-off | Maturity |
|---|---|---|---|
| Path-scoped rule in `.claude/rules/` | The instruction applies to one part of the repository. ([memory](https://code.claude.com/docs/en/memory)) | Not in context until a matching file is touched. | Established |
| Subdirectory CLAUDE.md | A folder has its own conventions. ([memory](https://code.claude.com/docs/en/memory)) | Loads on demand; not listed under "Memory files" in `/context all`. | Established |
| Hook (topic 4.4) | The rule can have no exceptions. ([best practices](https://code.claude.com/docs/en/best-practices)) | More work to write; it is code, not prose. | Covered in 4.4 |
| Deny rule or managed setting (topic 3.4) | An action must be blocked. ([best practices](https://code.claude.com/docs/en/best-practices)) | Blocks only; cannot explain a convention. | Covered in 3.4 |
| Auto memory | You want Claude to keep its own notes on one machine. ([memory](https://code.claude.com/docs/en/memory)) | You did not write it; it is not shared. | Emerging |
| The prompt itself | The instruction is for this one task. | Gone next session, and can be lost on compaction. ([memory](https://code.claude.com/docs/en/memory)) | Established |

**When not to use CLAUDE.md**

- **For a rule that must always hold.** The docs: "If you keep adding emphasis to a CLAUDE.md line and Claude still misses it, that's a sign the line belongs in a hook." ([best practices](https://code.claude.com/docs/en/best-practices))
- **For facts Claude can read from the code and would go and look for.** ([best practices](https://code.claude.com/docs/en/best-practices))
- **For one-off instructions.** Put those in the prompt.
- **For secrets.** A project CLAUDE.md is shared through source control. ([memory](https://code.claude.com/docs/en/memory)) Keeping secrets out of shared files is the rule from topic 1.6; it is not a statement from this lesson's sources.

**Three ways to make a clean "before"** (team advice, built on documented flags)

| Method | What it does | Trade-off |
|---|---|---|
| Two folders, one without the file (used in section 5) | Only the project file differs. | User CLAUDE.md still loads in both. |
| `--safe-mode` | Starts with all customisations disabled: CLAUDE.md, skills, plugins, hooks, MCP, auto memory. Authentication, model selection and permissions work normally. ([CLI reference](https://code.claude.com/docs/en/cli-reference)) | It also removes your project CLAUDE.md, so it can only be the "before" condition. Before and after then differ in more than one thing. |
| `--bare` | Skips auto-discovery of hooks, skills, commands, subagents, plugins, MCP servers, auto memory and CLAUDE.md. ([headless](https://code.claude.com/docs/en/headless)) | Does not use subscription login, so `ANTHROPIC_API_KEY` must be set. Same "before only" problem. The docs recommend it for CI and scripted calls, so it is also what a production pipeline may use (topic 3.5). |

Whichever you use, state it in your results and keep it identical across runs.

---

## 8. Common mistakes

**1. Vague instructions**

- *How to spot it:* a line you cannot check with a script or a glance, such as "Format code properly". Behaviour varies between runs.
- *How to fix it:* rewrite it as something verifiable, such as "Use 2-space indentation". ([memory](https://code.claude.com/docs/en/memory))

**2. Writing down what the code already says**

- *How to spot it:* the file describes the folder layout or lists dependencies. It keeps growing.
- *How to fix it:* apply the two questions to every line: "Could it find this by reading the code? Would it actually go and look?" Delete the lines where both answers are yes. `/doctor` proposes such trims. ([best practices](https://code.claude.com/docs/en/best-practices), [memory](https://code.claude.com/docs/en/memory))

**3. Adding IMPORTANT to a missed line**

- *How to spot it:* capitals and repeated emphasis in the file, and the line is still missed.
- *How to fix it:* the docs name two causes: "Either the file has grown long enough that the line gets lost, or the line is a rule that can't have exceptions, in which case it belongs in a hook." Shorten the file, or move the rule to a hook. ([best practices](https://code.claude.com/docs/en/best-practices))

**4. Treating CLAUDE.md as enforcement**

- *How to spot it:* a line like "Never do X" guards something that would be costly if it happened once.
- *How to fix it:* use a `PreToolUse` hook to block the action regardless of what Claude decides. Keep the CLAUDE.md line as explanation if it helps. ([memory](https://code.claude.com/docs/en/memory))

**5. Contradictory instructions across files**

- *How to spot it:* behaviour flips between runs. Your user file says one thing and the project file another. Remember that files are concatenated, not overridden.
- *How to fix it:* run `/memory` to list every file that loads, read them together, and remove the conflict. `/doctor prompt-audit` reports contradictions (v2.1.283 or later). ([memory](https://code.claude.com/docs/en/memory))

**6. The file never loaded**

- *How to spot it:* nothing in the file has any effect.
- *How to fix it:* run `/context all` and check that the file is listed under "Memory files". Check that the file is in the working directory or above it, not in a subdirectory (those load on demand and are not listed there). ([memory](https://code.claude.com/docs/en/memory))

**7. A parent CLAUDE.md leaking into the test**

- *How to spot it:* the "before" runs already follow rules you did not expect. The test repository sits below a folder that has its own CLAUDE.md.
- *How to fix it:* move the test repository outside that folder. Files from every directory above the working directory load. ([memory](https://code.claude.com/docs/en/memory))

**8. Judging from one run**

- *How to spot it:* the claim is "it works", with no count.
- *How to fix it:* run each condition 5 to 10 times with the same prompt and the same `--model`, grade with a script, and report counts. (Team advice; the docs support the reason: compliance is not guaranteed. [memory](https://code.claude.com/docs/en/memory))

**9. Testing a rule Claude follows anyway**

- *How to spot it:* "before" and "after" both score 5 / 5.
- *How to fix it:* choose a rule where default behaviour differs, and make sure the prompt does not state the rule itself. (Team advice.)

**10. Auto memory or old sessions changing the test**

- *How to spot it:* later "before" runs start following the rule.
- *How to fix it:* set `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` and pass `--no-session-persistence`. ([memory](https://code.claude.com/docs/en/memory), [CLI reference](https://code.claude.com/docs/en/cli-reference))

**11. Believing imports save context**

- *How to spot it:* a short CLAUDE.md that imports several long files, and context use at session start is still high.
- *How to fix it:* move area-specific content into path-scoped rules or subdirectory CLAUDE.md files, which load on demand. ([memory](https://code.claude.com/docs/en/memory))

**12. Your commit or pull request rules are ignored**

- *How to spot it:* Claude's commit messages do not follow your CLAUDE.md lines about commits.
- *How to fix it:* Claude Code has built-in git guidance that can compete with your rules. The docs point to the `includeGitInstructions` and `attribution` settings. This lesson's brief does not explain those settings further; look them up on the memory page. ([memory](https://code.claude.com/docs/en/memory))

**13. Keeping a durable instruction only in the conversation**

- *How to spot it:* Claude followed it early in a long session and stops after `/compact`.
- *How to fix it:* put it in the project-root CLAUDE.md, which is re-read from disk after compaction. ([memory](https://code.claude.com/docs/en/memory))

**14. Compacting when you should clear (added 2026-11)**

- *How to spot it:* you `/compact` between unrelated tasks, and the summary still carries the old task.
- *How to fix it:* use `/clear` when the next task is unrelated. Use `/compact` only for the same task. ([best practices](https://code.claude.com/docs/en/best-practices))

**15. A third correction (added 2026-11)**

- *How to spot it:* Claude has missed the same point twice and you type a third correction.
- *How to fix it:* run `/clear` and write one better prompt. ([best practices](https://code.claude.com/docs/en/best-practices))

**16. Relying on `/rewind` to undo shell changes (added 2026-11)**

- *How to spot it:* files changed by Bash commands are still changed after a code restore. Mixed case: Bash changes to a file Claude already edited with its file tools are undone; a file only Bash touched is not.
- *How to fix it:* commit or stash in Git first, and revert with Git. ([checkpointing](https://code.claude.com/docs/en/checkpointing))

**17. A must-persist rule in a `paths:` rule or subdirectory file (added 2026-11)**

- *How to spot it:* the rule works, then fades after compaction until Claude touches a matching file again.
- *How to fix it:* drop the `paths:` frontmatter or move it to the project-root CLAUDE.md. ([context window](https://code.claude.com/docs/en/context-window))

**18. Hitting the auto-compaction error (added 2026-11)**

- *How to spot it:* an error after several compactions; context refills each time.
- *How to fix it:* one huge file or tool output is the cause per the docs. Stop pulling it into the window whole. The docs' troubleshooting page was not opened for this lesson. ([how Claude Code works](https://code.claude.com/docs/en/how-claude-code-works))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. You start `claude` in `~/work/shop/`. There is a `~/.claude/CLAUDE.md`, a `~/work/CLAUDE.md`, a `~/work/shop/CLAUDE.md`, a `~/work/shop/CLAUDE.local.md` and a `~/work/shop/src/api/CLAUDE.md`. Which files are in context at launch, in what order, and how do they reach the model? When does the remaining one load? What happens if two of them disagree?
2. A teammate writes "IMPORTANT: ALWAYS run the tests before finishing" in CLAUDE.md, and Claude still skips the tests sometimes. Explain why this can happen, using the words deterministic and non-deterministic. Then give two different fixes and say when each is the right one.
3. Describe the before and after test from section 5 to someone who has not seen it. What is the only difference between the two conditions? Name three things the script holds constant and why each matters. Why is "it worked when I tried it" not acceptable as a result?

**Added 2026-11 (long sessions)**

4. You told Claude a rule in chat, and you have a root CLAUDE.md rule and a `paths:` rule. After `/compact`, which are re-injected, which are summarised away, and why? How would you make the third one persist?
5. Four situations: an unrelated new task; the same task with a bloated window; Claude took a wrong path and edited files; two failed corrections. Which control fits each, and what does each cost or risk?
6. What can `/rewind` not undo? What do you do before using a code restore?

---

## 10. Sources

All taken from this topic's `resources.md`.

- How Claude remembers your project — https://code.claude.com/docs/en/memory
- Best practices for Claude Code (also used for the added 2026-11 sections 3.10, 4, 6, 7 and 8, on "Keep cost and context down" and "Steer the session") — https://code.claude.com/docs/en/best-practices
- Run Claude Code programmatically — https://code.claude.com/docs/en/headless
- CLI reference — https://code.claude.com/docs/en/cli-reference
- Quickstart (install and login; not cited in the body, covered in 3.1) — https://code.claude.com/docs/en/quickstart

Added 2026-11 (long sessions), from resources.md section 5b (maturity in section 6b; best practices is listed once, above):

- Explore the context window — https://code.claude.com/docs/en/context-window
- Checkpointing — https://code.claude.com/docs/en/checkpointing
- How Claude Code works — https://code.claude.com/docs/en/how-claude-code-works
- Commands reference — https://code.claude.com/docs/en/commands

Statements marked "team advice" or "team judgement" come from the "Team advice, not from the docs" section of `resources.md`, not from the docs.

**Not verified in the brief — check in the lab before relying on it**

- No `claude` command was run. The before and after behaviour in section 5 has not been tested.
- The exact `/context all` output and the exact wording of the `Loaded` line were not seen. Only the docs' description was read.
- Whether `sonnet` resolves to the model you expect was not confirmed. The CLI reference shows `claude-sonnet-5` only as an example value. Print the model used in your results.
- How a scripted `claude -p` run is allowed to write files is not in the brief. That is why the test asks for a text reply only. Topic 3.4 covers permissions.
- The effect of `--setting-sources` on the user-level CLAUDE.md was not stated on the pages read. The pages say only that project rules are skipped if `project` is excluded and `CLAUDE.local.md` is skipped if `local` is excluded. ([memory](https://code.claude.com/docs/en/memory), [CLI reference](https://code.claude.com/docs/en/cli-reference)) So this lesson does not use that flag to build the "before" condition.
- Whether the exit code is always non-zero when a failure happens inside a `-p` run. The docs say only that the failure is printed as the result on stdout and that failed runs exit non-zero.
- How to install `jq` is not in the brief.
- (added 2026-11) No sample "Compact Instructions" body exists in the docs read, and whether the heading must match exactly is not stated. Default auto-compact thresholds and accepted `/autocompact` values were not checked. The auto-compaction troubleshooting page was not opened. No compaction behaviour was run.
- Versions change fast: the brief records Claude Code 2.1.332 as the latest changelog entry on 2026-11-25. Run `claude --version` and compare with the version minimums named in this lesson.
