# Cheat sheet 3.1: Claude Code basics (setup, first session, built-in tools, daily routine, explore-plan-code-commit, effort)

## 1. What it is and maturity

**What it is:** Claude Code is an agentic assistant in your terminal: you give a task in plain language, and it reads the project, changes files, runs commands and checks the result.

**Maturity:** core workflow **Established**. Exact defaults (permission mode, default tool set, task tools) **Emerging**. Plan mode and effort: **Established** in concept, **Emerging** in details. The name "explore-plan-code-commit" is not official docs wording; it is composed from documented pieces. All prompts and commands here are "not run by the content team"; you verify them in the lab.

## 2. Key terms

| Term | Meaning |
|---|---|
| Agentic | Takes actions, looks at the result, decides the next action itself |
| Model | The language model; reads text, decides what to do next |
| Tool | One named action the model can ask for (e.g. read a file). The model acts only through tools |
| Agentic harness | Layer around the model that provides tools and manages context. Claude Code is the harness |
| Agentic loop | Gather context, take action, verify results; repeats until done |
| Permission mode | Sets how often Claude Code asks before running a tool |
| Checkpoint | Snapshot of a file taken before Claude edits it |
| Session | One conversation; saved as JSONL under `~/.claude/projects/` |
| Compaction | Automatic replacement of older context with a shorter version; early instructions can be lost |
| CLAUDE.md | Project file of instructions; `/init` generates a starter |
| Check | Anything that returns pass or fail: test, build exit code, linter, diff script, browser screenshot |
| Plan mode | Researches and proposes changes without editing source |
| Effort | How much the model thinks (adaptive reasoning) |

## 3. How it works

```mermaid
flowchart LR
    E["1 Explore<br/>read-only questions"] --> P["2 Plan<br/>plan mode, no source edits"]
    P -- "No, keep planning" --> P
    P -- "you approve" --> C["3 Code<br/>small change + pass/fail check"]
    C -- "check fails" --> C
    C --> M["4 Commit<br/>read the diff, commit, /clear"]
```

Effort is a dial at any step, not a step.

Inside one request:

1. You run `claude` in the project folder and type a request.
2. Model gathers context: search and `Read` (on Mac, search is `Bash` running `find`/`grep`).
3. Model acts: `Edit` or `Write` (ask permission in Manual mode).
4. A checkpoint saves the old file contents before the edit lands.
5. Model verifies: `Bash` runs the tests, reads the output.
6. If the check fails, loop back to gather and act.
7. Claude reports. You read the evidence (command and output) and the diff.

Phase to tools: Gather = `Read` + search; Act = `Edit`, `Write`, `Bash`; Verify = `Bash`, `Read`. (Tool-to-phase mapping is the content team's reading.)

## 4. Syntax and commands

Install and start (not run by the content team):

```bash
curl -fsSL https://claude.ai/install.sh | bash
claude --version
cd /path/to/your/project
source .venv/bin/activate
claude
```

Other installs: `irm https://claude.ai/install.ps1 | iex` (Windows PowerShell), `brew install --cask claude-code` (no self-update; `brew upgrade claude-code`), `winget install Anthropic.ClaudeCode`.

Shell commands: `claude` | `claude "task"` | `claude -p "query"` (one answer, exit) | `claude -c` (continue latest in this dir) | `claude -r` (resume).
Session commands: `/clear`, `/resume`, `/help`, `/exit` (or Ctrl+D twice), `/doctor`, `/init`, `/context`, `/compact focus on the API changes`, `/rewind` (or `Esc` twice), `/usage`, `/model`, `/tasks`.

Core tool names (Manual mode, inside working dir): `Read` no ask; `Edit`, `Write`, `Bash`, `WebFetch`, `WebSearch` ask; `Glob`, `Grep`, `LSP`, `Agent`, `AskUserQuestion` no ask; `Skill` some. Plan tools: `EnterPlanMode`, `ExitPlanMode`.

A prompt with a check:

```text
add a function greet(name) to app.py that returns "Hello, <name>!". add a test for it in test_app.py. run python -m pytest after, and keep going until the tests pass. then show me the command you ran and its output.
```

Minimal CLAUDE.md:

```markdown
# Commands
- Install: python3 -m pip install -r requirements.txt
- Run all tests: python -m pytest
- Run one test file: python -m pytest test_app.py
```

Plan mode:

```bash
claude --permission-mode plan
```

```json
{ "permissions": { "defaultMode": "plan" } }
```

(in `.claude/settings.json`). Other ways in: `Shift+Tab`, or prefix a prompt with `/plan`. Status bar shows `⏸ plan mode on`. Approval options: "Yes, and use auto mode" / "Yes, manually approve edits" / "No, keep planning". `Ctrl+G` edits the plan.

Effort:

```text
/effort          (slider)
/effort high     (set and save)
/effort auto     (clear saved level for this model)
```

Also: `claude --effort high`, env `CLAUDE_CODE_EFFORT_LEVEL`, settings key `effortLevel`, `effort` in skill/subagent frontmatter, `ultrathink` in a prompt (one turn).

Permission rule form: `ToolName(specifier)`, e.g. `Bash(npm run *)`, `Edit(/src/**)`.

## 5. Decision rules

- Use **Manual or Accept edits** while learning, so you see each tool call; not Auto (you then rely on a classifier, not your own approval). (Content team's teaching choice.)
- Use **plan mode** when the change touches several files or the approach is unclear; not for a rename or one-line fix.
- Use a **brainstorm prompt that writes `SPEC.md`** when you cannot yet say what you want; then build in a fresh session.
- Use **`claude -p`** for one question or a pipe; not when you need back-and-forth.
- Use **`/effort low`** for fast back-and-forth, **`medium`** for everyday clear-scope work, **`high`** for edge-case or unfamiliar-code bugs, **`max`** only for hard unattended problems (test first; may overthink).
- Use **`ultrathink`** for one deeper turn; not "think hard" (not recognized).
- Use **`/clear`** between unrelated tasks, and after two failed corrections write a better prompt.
- Use a **hook** (topic 4.4) for a rule that must never be broken; not more capital letters in CLAUDE.md.
- Use **`Esc`** to stop a wrong path now; type a correction and `Enter` to queue it.
- Do not use it when you cannot give it a check, when the action cannot be undone locally (database, API, deployment), or while learning a skill for the first time.
- Stricter checks, loose to strict: prompt line, `/goal`, `Stop` hook (exit code 2 sends Claude back to work), `/code-review`. `/verify` builds and runs the app.

## 6. Common mistakes

- Accepting "done" without evidence → put the check in the prompt; ask for the command and its output.
- Vague request → name the symptom, the place to look and the check.
- Launching `claude` before activating the venv → exit, activate, relaunch (each `Bash` call is a separate process).
- Expecting `Grep`/`Glob` on Mac → nothing is broken; they appear as `Bash` running `grep`/`find`. A rule for `Grep` will not fire.
- Treating checkpoints as full undo → they cover file changes only, not remote actions, and not files only a `Bash` command touched.
- One endless session → `/clear` between tasks; lasting rules in CLAUDE.md.
- Long CLAUDE.md → keep only what Claude cannot find in the repo; test command first.
- Leftover `ANTHROPIC_API_KEY` → check env; use `/login` to pick the account you intend.
- `claude: command not found` → open a new terminal; else install dir is not on PATH (exact fix not verified in lesson).
- `Shift+Tab` at the plan prompt → it approves the plan; press `Esc` first to leave.
- Approving a plan unread → "No, keep planning", or edit with `Ctrl+G`.
- `/effort` does nothing → check `CLAUDE_CODE_EFFORT_LEVEL`, model support (falls back), or an organisation default.
- `max` in `effortLevel` → not accepted (nor in `modelSettings`); `max` is session-only unless set via the env var.
- Committing without review → read the diff, ask for evidence, consider `/code-review`.

## 7. Numbers and limits

| Item | Value | Source |
|---|---|---|
| `Bash` default timeout | 2 minutes (`BASH_DEFAULT_TIMEOUT_MS`) | tools reference |
| `Bash` max timeout | 10 minutes (`BASH_MAX_TIMEOUT_MS`) | tools reference |
| `Bash` output | about 30,000 chars inline on success; failure cut to about 10,000 chars (start and end) | tools reference |
| `Glob` cap | 100 files, sorted by modification time | tools reference |
| CLAUDE.md size | stay under 200 lines | memory guide (linked from best practices) |
| Effort levels in order | `low`, `medium`, `high`, `xhigh`, `max` | model configuration |
| `medium` is default on | Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5 (`xhigh` on Opus 4.7) | model configuration |
| Opus 4.6 / Sonnet 4.6 | `low`, `medium`, `high`, `max` only; `xhigh` runs as `high` | model configuration |
| Effort precedence | env var, then in-session pick, then `--effort`, then settings, then model default | model configuration |
| `s` in `/effort` slider | session only (v2.1.257 or later) | model configuration |
| `ultrathink` | raises that turn to `xhigh` in terminal (v2.1.311 or later) | model configuration |
| Auto mode default | starting mode from v2.1.283 | how Claude Code works |
| Version seen | 2.1.332 on 2026-11-25 (yours may differ; run `claude --version`) | changelog |

## 8. Interview one-liners

1. **What happens after you type a request?** Model plus tools in a harness: gather context, act, verify, repeat; tools ask permission by mode; checkpoint before edits; you read the evidence at the end.
2. **"All tests pass" appears. Now what?** On its own it tells you little. Look for the command and output in the transcript, run it yourself, read the diff; better, put the check in the request.
3. **Why do exact tool names matter?** They are the strings in permission rules, subagent tool lists and hook matchers. On Mac, search is `Bash`, so a `Grep` rule misses it.
4. **Risks of an agent on your machine?** Wrong edits and commands. Limit with a deliberate mode, reading prompts, clean Git tree and `git diff`. Checkpoints do not undo remote actions; CLAUDE.md is not enforced, hooks are.
5. **How do you choose effort?** `medium` for everyday, `high` for edge cases, `low` for quick work, `max` only unattended and tested first. Higher costs more time and tokens; the env var wins over `/effort`.

## 9. Links

- Quickstart (Essential, 20 min): https://code.claude.com/docs/en/quickstart
- Tools reference (Essential, 30 min skim): https://code.claude.com/docs/en/tools-reference
- Best practices (Essential, 30 min): https://code.claude.com/docs/en/best-practices
