# Lab 4 starters

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

This file holds fallbacks. Use them only if your own earlier work is missing or broken. Everything here is synthetic. No file holds a real secret.

Contents:

- Part A: fallback for the Lab 3 repository
- Part B: synthetic data and the trigger-test prompt pool
- Part C: fallback for the 4.5 starter kit (`devkit`), for milestone 6 only
- Part D: evidence template

---

## Part A: fallback Lab 3 repository (`notes-repo`)

Lab 3 builds a sample repository with CLAUDE.md, permission rules and a scripted run (`curriculum/TOPICS.md`, Lab 3 row). Lab 4 needs only the repository, the CLAUDE.md and one permission rule. The scripted run is not needed.

Build it:

```bash
mkdir -p lab4-work/notes-repo/src lab4-work/notes-repo/tests lab4-work/notes-repo/notes lab4-work/notes-repo/.claude
cd lab4-work/notes-repo
touch src/__init__.py tests/__init__.py
git init
```

`CLAUDE.md`:

```markdown
# notes-repo

Tiny Python notes helpers. Synthetic data only.

- Run the tests with `python -m pytest -q`.
- Source is in `src/`. Tests are in `tests/`.
- Never read `.env` files. Never delete files with `rm -rf`.
- Keep changes small. Show the test output as evidence.
```

`.claude/settings.json` (strict JSON):

```json
{
  "permissions": {
    "deny": ["Read(./.env.*)"]
  }
}
```

`.env.example` (a placeholder, not a secret):

```text
EXAMPLE_SETTING=replace-me
```

`src/notes.py` (two faults are planted on purpose):

```python
"""Tiny notes helpers. Synthetic data only."""


def add_note(notes, text):
    notes.append({"text": text})
    return notes


def find_notes(notes, word):
    return [n for n in notes if word in n["text"]]


def word_count(text):
    return len(text.split(" "))
```

`src/report.py`:

```python
from src.notes import find_notes


def report(notes, word):
    hits = find_notes(notes, word)
    return f"{len(hits)} notes mention {word}"
```

`tests/test_notes.py`:

```python
from src.notes import add_note, find_notes, word_count


def test_add_note():
    assert add_note([], "hi") == [{"text": "hi"}]


def test_find_is_case_insensitive():
    notes = add_note([], "Buy Milk")
    assert find_notes(notes, "milk") == [{"text": "Buy Milk"}]


def test_word_count_ignores_extra_spaces():
    assert word_count("a  b") == 2
```

`notes/meeting.md`:

```markdown
# Meeting notes (synthetic)

- Buy milk before Friday.
- Ask Sam about the budget.
```

Then:

```bash
python -m pytest -q
git add .
git commit -m "Starting point"
```

What you should see: two tests fail (case-insensitive search, extra spaces) and one passes. The code is as the content team wrote it and has not been run. If the commit fails because git has no user name, set it with `git config user.name` and `git config user.email` for this repository, using made-up values.

To make an uncommitted change later, edit a comment in `src/notes.py` and do not commit it.

---

## Part B: synthetic data

### Trigger-test prompt pool for milestone 1

Use these only if you cannot think of your own. Adapt them to your description.

Should trigger (the skill describes uncommitted changes):

1. "What changed in my repo since the last commit?"
2. "Can you write me a commit message for what I did?"
3. "Review my diff and tell me anything risky."
4. "Summarize my uncommitted changes."
5. "I edited notes.py. What did I touch?"

Should not trigger:

1. "Explain what a list comprehension does."
2. "Write a commit message for a project about gardening, here is the plan: plant tomatoes."
3. "Run the tests."
4. "What is in CLAUDE.md?"
5. "Rename the function word_count to count_words everywhere."

Add your own near-miss prompts. Your results table matters more than these exact words.

### Hand-test JSON for milestone 4

```bash
echo '{"tool_name":"Bash","tool_input":{"command":"rm -rf build"}}' | .claude/hooks/block-rm-rf.sh; echo $?
echo '{"tool_name":"Bash","tool_input":{"command":"ls"}}' | .claude/hooks/block-rm-rf.sh; echo $?
echo '{"tool_name":"Bash","tool_input":{"command":"rm -r -f build"}}' | .claude/hooks/block-rm-rf.sh; echo $?
echo '{"tool_name":"Edit","cwd":"'"$PWD"'","tool_input":{"file_path":"src/notes.py"}}' | .claude/hooks/check-edit.sh; echo $?
```

The first three use the hook-script names from the reference design. Rename them if yours differ. The fourth needs a `cwd` field, which the hook JSON has (4.4 lesson, section 3.7).

---

## Part C: fallback for the 4.5 starter kit (`devkit`)

If your milestones 1 to 5 are not usable, do milestone 6 with this kit. It is the starter kit from `lessons/04-extending-claude-code/4.5-plugins/lesson.md`, section 5. In milestone 6, use `devkit` where the lab says `lab4-kit`, and `devkit-marketplace` for the marketplace.

Layout:

```text
devkit/
  .claude-plugin/plugin.json
  skills/review-notes/SKILL.md
  commands/summarize.md
  agents/reviewer.md
  agents/explorer.md
  hooks/hooks.json
  scripts/block-rm-rf.sh
  scripts/log-tool.sh
  scripts/note-edit.sh
```

`.claude-plugin/plugin.json`:

```json
{
  "name": "devkit",
  "description": "Lab 4 starter kit: skill, command, subagents, hooks",
  "version": "1.0.0",
  "author": { "name": "Your Name" }
}
```

`skills/review-notes/SKILL.md`:

```markdown
---
name: review-notes
description: Review a notes file for unclear sentences
disable-model-invocation: true
---

Read the file the user names. List any unclear sentences and suggest a rewrite for each.
```

`commands/summarize.md`:

```markdown
---
description: Summarize a file in three bullets
argument-hint: [filename]
---

Summarize $ARGUMENTS in exactly three bullet points.
```

`agents/reviewer.md`:

```markdown
---
name: reviewer
description: Reviews code for bugs. Use after edits.
tools: Read, Grep, Glob
---

You review code. Report bugs only. Never edit files.
```

`agents/explorer.md`:

```markdown
---
name: explorer
description: Finds where things are defined
tools: Read, Grep, Glob
---

You find where functions and classes are defined. Never edit files.
```

`hooks/hooks.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/block-rm-rf.sh\"" }
        ]
      },
      {
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/log-tool.sh\"" }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/note-edit.sh\"" }
        ]
      }
    ]
  }
}
```

`scripts/block-rm-rf.sh`:

```bash
#!/usr/bin/env bash
cmd=$(jq -r '.tool_input.command')
if echo "$cmd" | grep -q 'rm -rf'; then
  echo "Blocked by devkit: rm -rf is not allowed" >&2
  exit 2
fi
exit 0
```

`scripts/log-tool.sh`:

```bash
#!/usr/bin/env bash
jq -r '.tool_name' >> "${TMPDIR:-/tmp}/devkit-tools.log"
exit 0
```

`scripts/note-edit.sh`:

```bash
#!/usr/bin/env bash
f=$(jq -r '.tool_input.file_path')
echo "edited: $f" >> "${TMPDIR:-/tmp}/devkit-tools.log"
exit 0
```

Then `chmod +x devkit/scripts/*.sh`. With this kit, the skill runs as `/devkit:review-notes` and the command as `/devkit:summarize`. The log file is `devkit-tools.log`, not `lab4-tools.log`.

Remember: if you also have the 4.5 exercise installed from before, uninstall it first so names do not clash.

---

## Part D: evidence template

Copy into `lab4-work/EVIDENCE.md`.

```markdown
# Lab 4 evidence

Claude Code version:
Date:
Cost cap I set:
Prompts used so far (running count):

## M0
- Read of .env.example refused? (yes/no, what message)

## M1 skill
| # | Prompt | Should trigger? | Did it? |
|---|---|---|---|
| 1 | | yes | |
(10 rows; second round if you changed the description)
- /context Skills row before invoking:
- /context Skills row after invoking:
- Why they differ:

## M2 command
- What Claude received for /review-change src/notes.py:
- Did Claude run it without me typing it? 
- What happened with no argument:

## M3 subagents
- Limit test, who edited the file:
- Isolation test, route that worked:
- Delegation test, both subagents ran? Caller from src/report.py named?

## M4 hooks
- Hand test results (command, exit code):
- Session results:
- One thing each hook cannot do:
  - block:
  - log:
  - check:

## M5 whole task
| Part | Evidence it ran |
|---|---|
| Permission rule | |
| Command | |
| Subagents | |
| Skill | |
| Hooks | |
- Do subagent tool calls appear in the log?
- One thing the kit does not cover:

## M6 plugin
- validate result:
- --strict warnings kept and why:
- Double-run shown (log lines per Bash call):
- After deleting originals:
- Command body change needed? What and why:
- Install output:
- Before and after test:
- claude plugin details inventory and always-on figure:
- Clean-up done (yes/no):
```
