Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 3: Prepare a repository for Claude Code from nothing

## Goal

You take a small, plain Python repository and prepare it for Claude Code. You finish with:

- a `CLAUDE.md` that changes behaviour, proven by a before and after test;
- permission rules in `.claude/settings.json`, with one action shown being blocked;
- a scripted run (`claude -p`) that writes a structured report;
- a separate verifier that does not trust the run;
- a schedule that fires the run, and an alert when the run record is missing.

The repository is called `shop`. It is synthetic. It holds no real data and no real secret.

## What this lab combines

This lab builds only on topics 3.1 to 3.5. Facts come from each topic's `resources.md` and `lesson.md`.

| Topic | What you use | Files |
|---|---|---|
| 3.1 Claude Code basics | First session, built-in tools, plan mode, a check in the prompt, the daily routine, effort | `lessons/03-claude-code/3.1-claude-code-basics/lesson.md` and `resources.md` |
| 3.2 How Claude Code works inside | The loop, turns, context window, transcript, map to your 2.2 loop | `lessons/03-claude-code/3.2-claude-code-internals/lesson.md` and `resources.md` |
| 3.3 CLAUDE.md and memory | Writing the file, the before and after test, steering a long session | `lessons/03-claude-code/3.3-claude-md-and-memory/lesson.md` and `resources.md` |
| 3.4 Settings and permissions | Allow and deny rules, modes, proving a block | `lessons/03-claude-code/3.4-settings-and-permissions/lesson.md` and `resources.md` |
| 3.5 Scripted runs | `claude -p`, JSON output, schema, limits, failure handling, verifying, scheduling | `lessons/03-claude-code/3.5-scripted-runs/lesson.md` and `resources.md` |

Earlier work reused (each has a fallback in `starter.md`):

- A small Python project with one passing pytest test (topic 1.1). Fallback: the `shop` repository in `starter.md`.
- A JSON schema written by hand (topic 1.3). Fallback: the schema in `starter.md`.
- Your hand-written agent loop (topic 2.2). Used on paper only, in milestone 2. Fallback: the mapping table in the 3.2 lesson.
- Environment variables (topic 1.6). Used for keys. Nothing secret goes in a file.

## Extension from the gap analysis

`curriculum/GAP_ANALYSIS.md`, Step 6, extends Labs 2, 4, 5, 10 and 13. It lists no extension for Lab 3. So there is nothing extra here.

Lab 4 (the module 4 lab) reuses this repository. Keep `~/claude-lab3/shop` when you finish.

## Prerequisites

- Topics 1.1, 1.9, 1.3, 2.2 (or use Starter F) and 3.1 to 3.5 done.
- Basic Python and a terminal.
- A paid Claude account. See Cost.
- `jq` installed (a small program that reads JSON). The docs use it in every example. How to install it is not in the topics, so use your own package manager.
- Git is optional. Topic 13.1 teaches it. This lab uses four git commands and gives a no-git route.

## Setup

1. Pick a folder outside this workspace: `~/claude-lab3/`. The workspace has its own `CLAUDE.md`. Claude Code loads `CLAUDE.md` files from every folder above the working directory. A repository inside the workspace would load it too and spoil your before and after test. (3.3 lesson, section 4.)
2. Check Claude Code is installed: `claude --version`. It prints a number and `(Claude Code)`. Write the number down. Flags change between versions.
3. Open the environment variable table below and check your shell.

| Variable | Needed? | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | Only for the optional `--bare` run | Set it in your own shell, never in a file. If it is set, Claude Code may bill the API key instead of your subscription (3.1 lesson). Check without printing it: `[ -n "$ANTHROPIC_API_KEY" ] && echo set \|\| echo not set` |
| `CLAUDE_CODE_DISABLE_AUTO_MEMORY` | Milestone 3 | The test script sets it to `1` so notes from one run cannot change the next |
| `CLAUDE_CODE_EFFORT_LEVEL` | Should be unset | If set, it overrides `/effort` (3.1 lesson) |
| `LAB3_CLAUDE_BIN` | Optional | This lab's own variable. Replaces the `claude` command with the stub in `starter.md` |
| `FAKE_CLAUDE_MODE` | Stub only | Chooses what the stub does |
| `LAB3_TIMEOUT` | Optional | Wall-clock limit in seconds for the wrapper |
| `LAB3_BARE` | Optional | `1` adds `--bare` to the wrapper command |

## Time

About 3 hours. These are estimates.

| Milestone | Minutes |
|---|---|
| 0 Set up the repository | 15 |
| 1 First session and routine | 25 |
| 2 Look inside | 15 |
| 3 CLAUDE.md and the before and after test | 35 |
| 4 Permissions and the blocked action | 25 |
| 5 Scripted run and structured report | 35 |
| 6 Verify and schedule | 20 |
| Wrap up (results file) | 10 |

## Cost and limits

Claude Code needs a paid account: a Claude subscription, or a Console account with pre-paid credits. The topics give no prices, and we did not measure the cost of this lab. ([quickstart](https://code.claude.com/docs/en/quickstart), 3.1 `resources.md`)

Caps you set:

- Every `claude -p` command in this lab carries `--max-turns` and `--max-budget-usd`. The numbers are placeholders from this lab, not recommended values.
- Worst case with the caps, not an estimate: milestone 3 runs 16 calls at 0.25 each, so at most about 4 dollars. Milestone 5 runs about 5 real calls at up to 0.50 each, so at most about 2.50 dollars. Real cost is probably far lower.
- Interactive sessions (milestones 1, 2, 3 stretch, 4) have no flag cap. Keep your prompts as written, and run `/usage` after each milestone.
- The budget cap is a client-side estimate, and spend can pass it by the cost of the last response (3.5 `resources.md`, facts 16 and 17).
- Hard ceiling: if you use a Console account, add only a small amount of pre-paid credit. The balance is then your limit. With a subscription, usage counts against your plan allowance.

No-spend route (the lab stays honest about what it skips):

- Milestones 0, 2 (on paper), 5 and 6 can run on the stub in `starter.md`. The stub prints canned JSON. It costs nothing.
- Milestones 1, 3 and 4 need a real model call. Without one, do the writing parts (CLAUDE.md, settings file) and skip the live proofs. Mark them "not proven" in your results file.

No cloud account is needed. The lab does not use cloud scheduled tasks, GitHub Actions or anything that pushes. You will not push anywhere.

## Files in this folder

| File | What it is |
|---|---|
| `lab.md` | The milestones. Build them yourself |
| `starter.md` | Fallback starters and synthetic data |
| `solution.md` | A reference design. Try the lab first |
| `rubric.md` | How to grade your own result |

## Rules for this lab

- No real secret in any file. The `.env` file holds a fake value.
- Test blocks only against harmless targets.
- Do not share or commit a transcript from `~/.claude/projects/`. It can hold secrets. (3.2 lesson.)
- Do not use `bypassPermissions`.
- Do not push anything.
