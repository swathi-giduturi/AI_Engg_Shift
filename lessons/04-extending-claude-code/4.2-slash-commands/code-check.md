# Code check: 4.2 slash commands

- Date: 2026-11-27
- Python: 3.12.13 (project venv in scratchpad, pytest 9.2.0 present, no packages installed)
- Files read: lab.md, solution.md, exercise.md, debug.md, lesson.md
- Work folder (outside this lesson folder): /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_04-extending-claude-code_4.2-slash-commands/
- No file in this lesson folder was edited.

**LIVE samples were not executed.** This folder has no LIVE Python samples. The Claude Code command files in debug.md (announce.md) and the command kit in exercise.md (qa/bug.md, qa/summary.md) need a running Claude Code session. They were not run, and no API key was used.

## Sample table

| # | Source file and section | Type | Result |
|---|---|---|---|
| 1 | lab.md, Step 9, `stamp.py` | OFFLINE | PASS |
| 2 | exercise.md, Starter files, `tools/check_bug.py` | OFFLINE | PASS |
| 3 | exercise.md, Check 1, `check_commands.py` | OFFLINE | PASS (runs cleanly; see note) |
| 4 | debug.md, The files, `tools/post.py` (mock, stated correct) | OFFLINE | PASS |

Not Python, so not counted as samples: exercise.md Starter `bugs/BUG-001.md`; debug.md `.claude/commands/announce.md` (LIVE, Claude Code command, not run); solution.md (reference Markdown command files, no Python); lesson.md (no Python blocks).

Totals: samples found 4. Ran 4. PASS 4. FAIL 0. SYNTAX OK 0. SKIPPED 0. LIVE 0 run.

## Commands and outputs

Run from the work folder, each with `perl -e 'alarm 60; exec @ARGV'` as the 60-second timeout.

1. `stamp.py`: `python stamp.py "Lab started"`
   - Output: `added: Lab started`, exit 0. `changelog.txt` held `2026-11-27 Lab started`. This matches lab Step 9.
2. `tools/check_bug.py`: `python tools/check_bug.py bugs/BUG-001.md`
   - Output: `PASS  bugs/BUG-001.md`, exit 0. Also checked a missing file: `FAIL  no such file: bugs/BUG-002.md`, exit 1, which is the stated behaviour.
3. `check_commands.py`: run from a folder with no learner files, as `python check_commands.py`
   - Output: `FAIL  missing file: .claude/commands/qa/bug.md`, exit 1. This is the expected result with no learner files. It means the script runs and rejects a missing answer.
   - Note: the reference answer path was NOT verified. A write of the reference `qa/summary.md` was refused by the tool, so the "All static checks passed" path was not run. The check is therefore only confirmed to run and reject a missing answer.
4. `tools/post.py`: `python tools/post.py releases "To engineers: Build 42 is ready for testing."`
   - Output: `outbox/releases-1.txt`, exit 0. A second call gave `outbox/releases-2.txt`. The bad-channel call `"bad channel"` gave `Channel must be letters and digits only.`, exit 1. This matches the debug.md description (numbering per channel, letters and digits only).

## Failures

None.

## Notes on what was not checked

- The debug.md symptoms (announce.md Symptom 1 to 3) need Claude Code to read the command file. They were not reproduced here. Only the mock `post.py` was run.
- The static checker in exercise.md was not confirmed against a correct learner answer.
- No `py_compile` or import check was needed, because there were no LIVE Python samples. No Anthropic, MCP, Claude Agent SDK or Pydantic imports appear in this folder.
