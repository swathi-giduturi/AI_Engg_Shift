Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `announce.md`, `post.py` and the outputs stated for them.

# 4.2 Debug task — the announce command

A colleague wrote a `/announce` command and says it is finished. It worked when they tried it on their own machine. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** small. There is no offline route, because the faults show only when Claude Code processes the file. Expect about ten short turns, the same kind of cost as the lab.

**Setup.** Claude Code installed (3.1). Nothing to install, no environment variable to set, no secret needed.

All data is synthetic. The "messaging system" is a script that writes a text file. Nothing is sent anywhere.

---

## The files

Make a new folder named `announce-debug/` and create these two files in it.

**`tools/post.py`** — the mock messaging system. It is correct. Do not change it.

```python
"""Mock messaging system. Writes a text file. Sends nothing anywhere."""
import sys
from pathlib import Path

if len(sys.argv) != 3:
    raise SystemExit('Usage: python3 tools/post.py "<channel>" "<text>"')

channel, text = sys.argv[1], sys.argv[2]
if not channel.isalnum():
    raise SystemExit("Channel must be letters and digits only.")

outbox = Path("outbox")
outbox.mkdir(exist_ok=True)
number = len(list(outbox.glob(f"{channel}-*.txt"))) + 1
path = outbox / f"{channel}-{number}.txt"
path.write_text(text + "\n", encoding="utf-8")
print(path)
```

**`.claude/commands/announce.md`** — the command with the faults.

```markdown
---
description: Write a team announcement and post it to a channel
argument-hint: "[channel] [audience] [message]
disable-model-invocation: true
allowed-tools: Bash(python3 tools/post.py *)
---

Earlier drafts, so that you do not repeat one:
!`ls drafts`

Write an announcement for the $1 channel, addressed to $2.
The message to announce is: $3

Steps:
1. Write the announcement as one short paragraph. Start it with "To <audience>:".
2. Post it by running exactly once: python3 tools/post.py "<channel>" "<paragraph>"
3. Tell me the file name that the script printed.
```

Do **not** create a `drafts/` folder yet.

---

## The intended behaviour

```text
/announce releases engineers "Build 42 is ready for testing"
```

should create `outbox/releases-1.txt`, containing one paragraph that starts with `To engineers:` and says that build 42 is ready for testing. Only a person should be able to start it, because it posts a message. The `post.py` call should need no permission prompt.

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "I cloned the repository this morning and typed the example line. Nothing happened: Claude never answered the command at all, and I got an error instead. The author says it works fine for them. They have been using the project for weeks and keep their old drafts in it."

**Symptom 2.** "Once it did run for me, the result was wrong. The file was named `outbox/engineers-1.txt`, not `releases-1.txt`. The paragraph started with `To Build 42 is ready for testing:`. The actual message was missing or made up."

**Symptom 3.** "Three odd things, maybe related. When I type `/ann`, the list shows no hint about what to type after the name. Claude Code asks my permission for the `post.py` command every time, although the file pre-approves it. And yesterday a teammate wrote 'let the engineers know build 42 is ready' in plain words, and Claude started the announce workflow by itself. The file clearly says `disable-model-invocation: true`."

---

## Reproduce the symptoms

Start `claude` inside `announce-debug/` and use the example line.

| Symptom | How to see it |
|---|---|
| 1 | Send the example line with no `drafts/` folder present. |
| 2 | In a terminal run `mkdir drafts`. Start a new session and send the example line again. Approve the `post.py` prompt once if it appears. Then read the file in `outbox/`. |
| 3 | Type `/ann` and look at the list entry. Watch for the permission prompt during symptom 2. The "started by itself" report depends on the model's choice, so you may not reproduce it. The other two signs are enough. |

A tip from the lab: to see what Claude actually received, send as your next message: `Quote the announce instructions you received, word for word, in a code block.`

Delete the `outbox/` folder between attempts so that the file numbers start again at 1.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line responsible. Do this before you change anything.
2. Fix the three faults in `announce.md`. Change as little as you can. Each fix touches one or two lines. Do not change `post.py`, and do not rewrite the steps.
3. Prove each fix:

   | Fix for | Proof |
   |---|---|
   | Symptom 1 | Remove the folder (`rmdir drafts`), start a new session, send the example line. Claude receives the prompt and works on it. |
   | Symptom 2 | `outbox/releases-1.txt` exists and its paragraph starts with `To engineers:` and mentions build 42. |
   | Symptom 3 | `/ann` shows a hint with three parts. No permission prompt for `post.py`. In a new session, the plain-text question from lab step 11 ("List the skills or custom commands that you could invoke yourself...") no longer lists `announce`. |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. One more question to answer in writing: which of the three faults is the most dangerous in a real team, and why?

Then compare your work with `solution.md`.
