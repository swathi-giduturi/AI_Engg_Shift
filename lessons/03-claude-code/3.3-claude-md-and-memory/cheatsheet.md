# Cheat sheet 3.3: CLAUDE.md, memory files and instruction design (plus steering long sessions)

**What it is:** CLAUDE.md is a markdown file of your rules, loaded into context at session start as a user message. It is context, not enforced config. This topic also covers keeping behaviour steady inside one long session.

Maturity: core CLAUDE.md practice, `/clear`, `/compact`, `/rewind`, `Esc` = **Established**. Auto memory, `AGENTS.md` reading, `/doctor prompt-audit`, `CLAUDE_CODE_NEW_INIT`, `/autocompact`, "Summarize up to here", idle compaction, 1M window, size limits = **Emerging** (check versions). Code in the lesson is a learning prototype, "not run by the content team".

## 1. Key terms

| Term | Meaning |
|---|---|
| CLAUDE.md | Your instructions file, loaded every session. |
| Auto memory | Notes Claude writes itself; per repo, local; first 200 lines or 25KB of `MEMORY.md` load. |
| Deterministic | The harness enforces it (hooks, deny rules, managed settings). |
| Non-deterministic | The model decides (prompt, CLAUDE.md, skills). |
| Import | `@path/to/file` inside CLAUDE.md; loads with the parent, saves no context. |
| Rule | File in `.claude/rules/`; with `paths:` frontmatter it loads only on a matching file. |
| Compaction | Claude Code summarises the conversation to free space (`/compact`). |
| Checkpoint | Saved point created by every prompt that starts a turn; used by `/rewind`. |
| Grader | A code check (e.g. `grep`) that scores a run, not eyeballing. |

## 2. How it works

1. Launch `claude`; that folder is the working directory.
2. Collect CLAUDE.md and CLAUDE.local.md from the working directory and every directory above.
3. Order root down to working directory; `CLAUDE.local.md` after `CLAUDE.md` in each folder.
4. Concatenate. Nothing overrides anything; conflicts may be picked arbitrarily.
5. Strip block-level HTML comments, expand `@imports`, add unscoped rules and the start of `MEMORY.md`.
6. Deliver as a user message after the system prompt.
7. On demand: a subdirectory CLAUDE.md or a `paths:` rule loads when Claude reads, writes or edits a matching file.
8. On `/compact`: root CLAUDE.md, unscoped rules and auto memory are re-injected from disk. Chat-only rules, nested CLAUDE.md and `paths:` rules are summarised away (nested and `paths:` reload on demand).

```text
Long session situation -> control
New unrelated task        -> /clear
Same task, bloated window -> /compact <focus>
Wrong path, files edited  -> Esc, then /rewind
Two failed corrections    -> /clear + one better prompt
```

## 3. Syntax and commands

Locations (broad to specific):
```text
Managed (macOS) /Library/Application Support/ClaudeCode/CLAUDE.md
Managed (Linux) /etc/claude-code/CLAUDE.md
User            ~/.claude/CLAUDE.md
Project         ./CLAUDE.md  or  ./.claude/CLAUDE.md
Local           ./CLAUDE.local.md   (add to .gitignore)
Auto memory     ~/.claude/projects/<project>/memory/   (MEMORY.md index)
```

CLAUDE.md example (lesson Part 1, learning prototype, not run by the content team):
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

Path-scoped rule and AGENTS.md share:
```markdown
---
paths:
  - "src/api/**/*.ts"
---
```
```markdown
@AGENTS.md
```

Session commands (typed inside a session):
```text
/context all          /memory           /init
/compact focus on the auth bug fix
/clear oauth-migration       /autocompact 500k
/rewind  (or Esc twice on empty prompt)  /branch [name]
/doctor    /doctor prompt-audit    /btw [question]
```

Rewind menu: Restore code and conversation, Restore conversation, Restore code, Summarize from here, Summarize up to here, Never mind.

Switches and test harness:
```bash
export CLAUDE_CODE_DISABLE_AUTO_MEMORY=1   # or "autoMemoryEnabled": false
claude -p "$PROMPT" --model sonnet --output-format json \
  --max-turns 5 --max-budget-usd 0.50 --no-session-persistence | jq -r '.result'
```
Also: `claude --continue --fork-session`, `claude --resume <name>`, `wc -m path/to/CLAUDE.md`. Add a "## Compact Instructions" section to CLAUDE.md to steer summaries.

## 4. Decision rules

- Use CLAUDE.md for commands, misleading code, decisions not in the repo, twice-corrected mistakes; not for facts Claude can read and would look up, or one-off instructions (put in the prompt).
- Use a `PreToolUse` hook, deny rule or managed setting when a rule can have no exceptions; not CLAUDE.md alone (keep a plain line as explanation).
- Use a `paths:` rule or subdirectory CLAUDE.md to save context; not imports (they load with the parent).
- Use `CLAUDE.local.md` or `~/.claude/CLAUDE.md` for personal prefs; project file for the team.
- Use `/clear` between unrelated tasks; `/compact` only for the same task.
- Use `/rewind` for a wrong path; not as version control (commit or stash first).
- Use `--safe-mode` or `--bare` only as the "before" condition: both also remove the project CLAUDE.md.
- Use subagents to keep tool output out of your window; they cost extra tokens.

## 5. Common mistakes

- Vague line ("Format code properly") -> verifiable ("Use 2-space indentation").
- Describing layout/dependencies -> apply the two questions, delete if both yes; `/doctor` proposes trims.
- Adding IMPORTANT to a missed line -> shorten the file or move the rule to a hook.
- Treating CLAUDE.md as enforcement -> `PreToolUse` hook.
- Contradicting files -> `/memory` to list all, remove the conflict; `/doctor prompt-audit`.
- File never loaded -> `/context all`, check "Memory files"; must be in working dir or above.
- Parent CLAUDE.md leaks into the test -> build the test repo outside the workspace.
- Judging from one run -> 5 to 10 runs per condition, code grader, report counts.
- Rule Claude follows anyway (5/5 both) -> pick a rule where default behaviour differs; prompt must not state it.
- Durable rule only in chat -> project-root CLAUDE.md.
- Must-persist rule in `paths:` file -> drop frontmatter or move to root CLAUDE.md.
- `/compact` between unrelated tasks -> `/clear`.
- Third correction -> `/clear` and write one better prompt.
- Rewind to undo shell changes -> Git.
- Auto memory or old sessions change the test ("before" runs start following the rule) -> `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` and `--no-session-persistence`.
- Believing imports save context -> move area content to `paths:` rules or subdirectory CLAUDE.md files (load on demand).
- Commit or PR rules ignored -> built-in git guidance can compete; see the `includeGitInstructions` and `attribution` settings on the memory page (lesson does not explain them further).
- Auto-compaction error after several compactions -> per the docs one huge file or tool output is the cause; stop pulling it into the window whole (docs troubleshooting page not opened for the lesson).

## 6. Numbers and limits

| Fact | Source |
|---|---|
| Target under 200 lines per CLAUDE.md | memory |
| `MEMORY.md`: first 200 lines or 25KB load | memory |
| Launch CLAUDE.md up to 4 MiB, larger is skipped | memory |
| Subdir CLAUDE.md or on-demand rule: 40,000 chars on 200K window (v2.1.309+, Emerging) | memory |
| Imports nest up to 4 hops | memory |
| Invoked skill bodies re-injected after compaction: 5,000 tokens each, 25,000 total | context window |
| Up to 5 recent files re-read; over 5,000 tokens becomes a path reference | context window |
| Last 100 checkpoints kept; snapshots swept after about 30 days (`cleanupPeriodDays`) | checkpointing |
| Prompt cache about 1 hour (subscription), 5 minutes (API key, cloud, credits) | best practices |
| Minimum versions: `AGENTS.md` v2.1.277, `/doctor prompt-audit` v2.1.283, `/autocompact` v2.1.221 (all Emerging) | memory, commands |
| 5 to 10 runs per condition (team advice, not docs) | lesson |

## 7. Interview one-liners

1. **How do you write a CLAUDE.md?** `/init` for a draft, then cut every line Claude could read from code; keep concrete commands, gotchas and unseen decisions, under 200 lines.
2. **How do you know it works?** Two repos differing only by the file, same prompt and `--model`, 5 to 10 `claude -p` runs each, code grader, report counts, plus a negative control.
3. **Claude ignores a rule. Why?** Check it loaded (`/context all`), is specific, has no conflict (`/memory`), file not too long; if no exceptions allowed, move it to a hook.
4. **600-line file, adherence dropping?** Prune first, then split into `paths:` rules and subdirectory files; imports do not save context.
5. **"Never delete `data/`": where does it go?** A deterministic control (`PreToolUse` hook or deny rule); keep a plain CLAUDE.md line as explanation.

## 8. Links

- Memory (locations, load order, imports, rules, auto memory): https://code.claude.com/docs/en/memory
- Best practices (what belongs in CLAUDE.md, hooks vs CLAUDE.md, `/clear` and `/compact`): https://code.claude.com/docs/en/best-practices
- Context window (what survives compaction): https://code.claude.com/docs/en/context-window

## 9. Self-check questions

Answer in your own words before looking at the lesson.

1. Which CLAUDE.md files load at launch, in what order, how do they reach the model, when does a subdirectory file load, and what happens when two disagree?
2. "IMPORTANT: ALWAYS run the tests" still gets skipped: explain with deterministic vs non-deterministic, and give two fixes.
3. Describe the before and after test: the one difference, three things held constant, and why one lucky run is not a result.
4. After `/compact`, which rules (chat-only, root CLAUDE.md, `paths:` rule) are re-injected or summarised away, and how do you make the last one persist?
5. Which control fits: unrelated new task, same task with bloated window, wrong path with files edited, two failed corrections?
6. What can `/rewind` not undo, and what do you do before a code restore?
