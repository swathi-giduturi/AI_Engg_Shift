# Backup of the sessions and agent sources

This folder keeps what you need to keep updating the course, or to reopen the work from another account. It was made on 2026-12-02.

## What is here

| Path | What it is |
|---|---|
| `sessions/<session id>/transcript.jsonl.gz` | The main conversation of each Claude Code session that built the course, compressed. One JSON object per line. **Kept on the original machine only: these three files are not in Git** (they contain the account email and tool output). They are in the full archives described below. |
| `sessions/<session id>/custom-title.json` | The title Claude Code gave the session. |
| `sessions/<session id>/workflow-scripts/` | The workflow scripts exactly as they were run in that session. |
| `sessions/<session id>/workflow-journals/` | For each workflow run, one file with what every agent in the run returned. |
| `workflow-scripts-as-run/` | All the workflow scripts from all sessions in one place, including early ones that were never copied into `.claude/workflows/`. Hard-coded paths and arguments are left as they were. |
| `agent-skill-sources/` | Copies of `.claude/agents/` (six agent definitions), `.claude/skills/` (the `/team` skill), `.claude/workflows/` (the current, portable scripts) and `CLAUDE.md`. The live copies stay where Claude Code reads them. |

## The three sessions

| Session id | Title | What it covers |
|---|---|---|
| `77036250-…` | CLAUDE.md workspace guidelines | The main build: rules, team design, roadmap, pilot, gap analysis, batch build, audits, deepening, code check, the study app. 25 November to 1 December 2026. |
| `ce696c12-…` | btw: what are the models used by each agent | A short side question session about which model each agent uses. |
| `6d234b62-…` | CLAUDE.md workspace guidelines | The continuation: GitHub push, teaching-quality check and pilot rewrites, review-item fixes, this backup and the two new pages. Started 1 December 2026 and still open when this was made; refresh the backup when you finish. |

## What is not in this folder

The per-agent transcripts (every subagent's own conversation) and the large tool-output files are about 2 GB and are too big for Git. A full copy of each session folder, with those, was made outside the repository as compressed archives (about 590 MB):

```
~/Documents/Agentic_AI_engg_session_backup/
  77036250-bfc1-4930-81a8-4e8213f47207.tar.gz
  ce696c12-a719-4de8-a439-9ac7e703ed98.tar.gz
  6d234b62-5a30-4471-835b-9c8cd6381baf.tar.gz
  memory.tar.gz
```

Keep that folder somewhere safe (an external drive or cloud storage). It is the only complete copy outside `~/.claude/projects`.

## Privacy

The transcripts (not in Git) contain everything said in the sessions and the output of every tool the agents used, including the course files, file paths on the original machine and the account email address Claude Code adds to its context. I scanned the main transcripts for API keys, tokens and private keys and found only the obviously fake strings used in lessons. Keep the transcripts out of any shared repository, and do not share them with anyone you would not share your own working notes with.

## How to restore

Claude Code stores each project's sessions under `~/.claude/projects/<project folder path with slashes replaced by dashes>/`. To look at a session again:

```bash
# Unpack a full archive back into place (adjust the folder name to your machine's path)
cd ~/.claude/projects/-Users-<you>-Documents-Agentic-AI-engg
tar -xzf ~/Documents/Agentic_AI_engg_session_backup/77036250-bfc1-4930-81a8-4e8213f47207.tar.gz

# Or read a transcript (the gzipped copies are only on the original machine, not in Git)
gzip -dc backup/sessions/77036250-bfc1-4930-81a8-4e8213f47207/transcript.jsonl.gz | less
```

Resuming a session on a different account or machine may not work, because the stored path and the account differ. The transcripts are still useful as a record of the decisions and of how each stage was done. The agent and skill sources are what you need to keep working: copy `agent-skill-sources/agents`, `skills` and `workflows` into `.claude/` of the new project folder if they are missing.

## Refreshing the backup

Sessions that are still open keep growing. When you finish, copy the transcript again:

```bash
SRC=~/.claude/projects/-Users-<you>-Documents-Agentic-AI-engg
gzip -c $SRC/<session id>.jsonl > backup/sessions/<session id>/transcript.jsonl.gz
```
