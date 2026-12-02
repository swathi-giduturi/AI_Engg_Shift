# Lab 4: An extension kit, shipped as a plugin

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

## Goal

Build one extension kit for a small Python repository. The kit has:

- one skill (with a second file next to it)
- one command
- two subagents
- three hooks

All five parts must work together on one task: reviewing a change. Then you package the kit as a plugin, install it in a fresh repository from your own local files, and prove it works with a before and after test.

Everything is synthetic. No real project, no real secret.

## What it combines

| Topic | What you use from it |
|---|---|
| 4.1 Skills | A `SKILL.md` with a trigger description, a second file, and a trigger test |
| 4.2 Slash commands | A command file with an argument, locked to manual use |
| 4.3 Subagents | Two subagents with tool limits, and a context-isolation test |
| 4.4 Hooks | Block a risky command, log every tool call, check after an edit |
| 4.5 Plugins | Package, validate, install locally, show it works, clean up |
| Lab 3 | The sample repository (CLAUDE.md, permission rule). A fallback is in `starter.md` |

Lab 3 itself is built in `lessons/03-claude-code/module-lab/`. The lab folder did not exist when this lab was written. If you have no usable Lab 3 repository, use Part A of `starter.md`.

Extension from `curriculum/GAP_ANALYSIS.md` (Step 6): "Lab 4 (ship as plugin, +0.5 h)". That is milestone 6 here.

## Prerequisites

- Topics 4.1, 4.2, 4.3, 4.4 and 4.5 done, or at least read.
- Claude Code installed and signed in (topic 3.1). Run `claude --version` and note it. Some plugin commands need a minimum version (see the 4.5 lesson, section 2).
- `jq` installed (`brew install jq` on macOS).
- Python 3 and `pytest` for the sample repository (topic 1.1).
- `git` for the sample repository. The skill in this lab uses `git diff HEAD`.

## Setup

1. Make a work folder outside any other project: `mkdir lab4-work && cd lab4-work`.
2. Get the sample repository. Use your Lab 3 repository if it works. Otherwise build the fallback from Part A of `starter.md`. Call it `notes-repo`.
3. Check the repository runs: `cd notes-repo && python -m pytest -q`. Two tests are meant to fail. That is the planted work for the kit.
4. Environment variables: none are needed for this lab. You do not put any key in any file. Claude Code uses the account you already signed in with (topic 3.1).
5. Keep a file `EVIDENCE.md` in `lab4-work`. Each milestone says what to write in it. A template is in `starter.md`.

## Time

About 4.5 hours (from `curriculum/TOPICS.md`). This is an estimate.

| Milestone | Estimate |
|---|---|
| 0 Setup | 0.25 h |
| 1 Skill | 0.75 h |
| 2 Command | 0.5 h |
| 3 Subagents | 0.75 h |
| 4 Hooks | 0.75 h |
| 5 Whole task | 0.5 h |
| 6 Plugin | 1 h |

## Cost and accounts

- **Paid calls: yes.** Milestones 1, 2, 3, 5 and 6 send prompts to Claude through Claude Code. Each subagent run makes its own requests on top of the main conversation (`4.3-subagents/resources.md`, setup facts).
- **No measured price.** The content team has no measured cost for this lab. Our rough estimate is 25 to 40 short prompts in total. Treat that as a guess.
- **Set a limit before you start.** If you use an API key, set a spending limit in your account. If you use a plan, watch your usage. Pick a cap (for example US$5 as a suggestion), write it in `EVIDENCE.md`, and stop and review if you reach it.
- **Keep prompts short** and name files, so the subagents do not wander. The subagent files in this lab set `maxTurns` and use a cheaper model for the explorer.
- **Local route (no model calls):** milestone 4 hand tests, `claude plugin validate`, `claude plugin list` and `claude plugin details` need no prompt. You can do the hook scripts and the plugin layout locally. You cannot prove the skill, command and subagents without a model.
- **No cloud account is needed.** Nothing is pushed, posted or published. You install only from your own local files, and you approve any other step yourself (`4.5-plugins/resources.md`, section 7).

## Safety rules

- A plugin can run code on your machine with your user rights (`4.5-plugins/resources.md`, fact 27). You wrote the kit, so you may install it. Do not install anyone else's kit for this lab.
- Hooks run shell commands. Read each script before you make it executable.
- Clean up at the end (milestone 6) so a test marketplace does not stay in your settings.

## Files in this folder

| File | Use |
|---|---|
| `lab.md` | The milestones. Start here. |
| `starter.md` | Fallback sample repository, synthetic data, fallback files, evidence template |
| `solution.md` | Reference design. Try the lab first. |
| `rubric.md` | Grade yourself |

## Sources (all in this repository)

- `lessons/04-extending-claude-code/4.1-skills/lesson.md` and `resources.md`
- `lessons/04-extending-claude-code/4.2-slash-commands/lesson.md` and `resources.md`
- `lessons/04-extending-claude-code/4.3-subagents/lesson.md` and `resources.md`
- `lessons/04-extending-claude-code/4.4-hooks/lesson.md` and `resources.md`
- `lessons/04-extending-claude-code/4.5-plugins/lesson.md` and `resources.md`
- `curriculum/TOPICS.md` (Lab 4 row) and `curriculum/GAP_ANALYSIS.md` (Step 6)
