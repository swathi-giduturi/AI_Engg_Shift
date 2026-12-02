Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `cc_model.py`, `predict.py` and the outputs stated for them.

# 3.2 Debug task — the paper model of Claude Code

A colleague wrote a small Python model of Claude Code's harness for the team's onboarding session. New joiners run it to predict what a session will do before they try the real thing. The colleague says it is finished: "it matches how Claude Code behaves."

It does not. The model has **4 planted faults** (the fourth was added 2026-11, deepening). Each fault is a wrong belief about Claude Code, written as code.

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none. The model runs no real command, reads no real file and calls no model. You need only Python. No package, no API key, no Claude Code session.

**What the model is, and is not.** It is a teaching toy. Project files, a "remote database", sessions and a tiny shell are all Python dictionaries and strings in memory. Its only purpose is to state, in code, what the lesson says about sessions, `Bash` and checkpoints. All data is synthetic.

---

## The code

Make a new folder, for example `work/debug/` inside this topic folder. Save this as `cc_model.py`.

```python
"""A small paper model of Claude Code's harness. Learning prototype.

It predicts what a session will do. It runs no real commands, reads no real
files and calls no model. All data is synthetic and held in memory.
"""
import fnmatch
import posixpath

PROJECT = "/home/dev/shop"  # the synthetic project directory


class HarnessModel:
    def __init__(self):
        self.files = {"app.py": "PRICE = 10\n"}    # local project files
        self.remote_db = {"orders_schema": "v1"}   # stands in for a remote database
        self.claude_md = "Run tests with: python -m pytest"
        self.sessions = {}                         # session ID -> history (a list of strings)
        self.current = None                        # ID of the open session
        self.checkpoints = []
        self.env = {}
        self.cwd = PROJECT
        self._count = 0
        self.deny_rules = ["aws *"]                # a deny rule, as in the settings file

    # --- sessions -------------------------------------------------------

    def _new_id(self):
        self._count += 1
        return f"session-{self._count}"

    def start_session(self):
        """Models typing `claude` in the project folder."""
        previous = self.sessions.get(self.current, [])
        self.current = self._new_id()
        self.sessions[self.current] = list(previous)
        return self.current

    def resume_session(self, session_id):
        """Models `claude --resume <session-id>`."""
        if session_id not in self.sessions:
            raise KeyError(f"No conversation found with session ID: {session_id}")
        self.current = session_id
        return self.current

    def fork_session(self):
        """Models `claude --continue --fork-session`."""
        history = self.sessions[self.current]
        self.current = self._new_id()
        self.sessions[self.current] = list(history)
        return self.current

    def tell(self, text):
        """Models something said in chat. It goes into the open session's history."""
        self.sessions[self.current].append(text)

    def context(self):
        """What the model can see: CLAUDE.md plus the open session's history."""
        return [self.claude_md] + self.sessions[self.current]

    def knows(self, text):
        return any(text in item for item in self.context())

    # --- the Bash tool --------------------------------------------------

    def bash(self, command):
        """Models one Bash tool call. Returns what the command prints.

        Understands only: export NAME=value, echo $NAME, cd <dir>, pwd,
        db-migrate <version>, and parts joined with ' && '.
        """
        output = []
        for part in command.split(" && "):
            words = part.split()
            if words[0] == "export":
                name, value = words[1].split("=", 1)
                self.env[name] = value
            elif words[0] == "echo":
                output.append(self.env.get(words[1].lstrip("$"), ""))
            elif words[0] == "cd":
                self.cwd = posixpath.normpath(posixpath.join(self.cwd, words[1]))
            elif words[0] == "pwd":
                output.append(self.cwd)
            elif words[0] == "db-migrate":
                self.remote_db["orders_schema"] = words[1]
                output.append(f"orders_schema is now {words[1]}")
            else:
                raise ValueError(f"The model does not know this command: {part}")
        printed = "\n".join(output)
        self.tell(f"Bash: {command} -> {printed}")
        return printed

    # --- Edit and checkpoints -------------------------------------------

    def edit(self, path, new_content):
        """Models one Edit tool call that has already passed its three checks."""
        self.checkpoints.append({
            "path": path,
            "content": self.files[path],
            "remote_db": dict(self.remote_db),
        })
        self.files[path] = new_content
        self.tell(f"Edit: {path}")

    def rewind(self):
        """Models pressing Esc twice: go back to the most recent checkpoint."""
        if not self.checkpoints:
            return None
        snapshot = self.checkpoints.pop()
        self.files[snapshot["path"]] = snapshot["content"]
        self.remote_db = snapshot["remote_db"]
        return snapshot["path"]

    # --- the permission check (added 2026-11, deepening) -----------------

    def permit(self, command, hook=None):
        """Models the permission result for one Bash call in Manual mode.

        Returns 'runs', 'prompt' or 'blocked'. `hook` is what a PreToolUse hook
        returned: None (no hook), 'allow', 'ask' or 'exit2'.
        """
        if hook == "exit2":
            return "blocked"
        if hook == "allow":
            return "runs"
        if any(fnmatch.fnmatchcase(command, rule) for rule in self.deny_rules):
            return "blocked"
        return "prompt"
```

Save this as `predict.py` in the same folder.

```python
"""Prints the model's predictions for three scenarios. No API calls, no cost."""
import sys

from cc_model import HarnessModel

scenario = sys.argv[1] if len(sys.argv) > 1 else ""

if scenario == "1":
    # Scenario for symptom 1: a decision made in chat, then several sessions.
    model = HarnessModel()
    first = model.start_session()
    model.tell("Decision: prices are stored in pence, not pounds.")
    model.start_session()  # the next morning: a plain `claude`
    print("new session knows the decision:", model.knows("pence"))
    print("new session knows the test command:", model.knows("pytest"))
    model.resume_session(first)
    print("resumed session knows the decision:", model.knows("pence"))
    model.fork_session()
    model.tell("Fork only: try integer division.")
    print("fork knows the decision:", model.knows("pence"))
    model.resume_session(first)
    print("original knows the fork-only note:", model.knows("integer division"))
elif scenario == "2":
    # Scenario for symptom 2: shell state across separate Bash tool calls.
    model = HarnessModel()
    model.start_session()
    model.bash("export APP_ENV=test")
    print("echo in a second call prints:", repr(model.bash("echo $APP_ENV")))
    print("echo in the same call prints:",
          repr(model.bash("export APP_ENV=test && echo $APP_ENV")))
    model.bash("cd /tmp")
    print("pwd after cd /tmp:", model.bash("pwd"))
    model.bash("cd src")
    print("pwd after cd src:", model.bash("pwd"))
elif scenario == "3":
    # Scenario for symptom 3: an edit, a remote change, then a rewind.
    model = HarnessModel()
    model.start_session()
    model.edit("app.py", "PRICE = 12\n")
    model.bash("db-migrate v2")
    print("rewind restored:", model.rewind())
    print("app.py after rewind:", repr(model.files["app.py"]))
    print("remote orders_schema after rewind:", model.remote_db["orders_schema"])
elif scenario == "4":
    # Scenario for symptom 4: a PreToolUse hook and a deny rule on the same call.
    model = HarnessModel()
    model.start_session()
    drop = "aws s3 rm s3://shop-staging/orders"
    print("no hook, aws s3 rm:", model.permit(drop))
    print("hook allow, aws s3 rm:", model.permit(drop, "allow"))
    print("hook allow, npm test:", model.permit("npm test", "allow"))
    print("hook exit 2, npm test:", model.permit("npm test", "exit2"))
    print("hook ask, aws s3 rm:", model.permit(drop, "ask"))
    print("no hook, npm test:", model.permit("npm test"))
else:
    raise SystemExit("Usage: python predict.py 1|2|3|4")
```

**Stated simplifications. These are not faults.**

- `edit` skips the three `Edit` checks. It models an edit that already passed them.
- `context` shows only CLAUDE.md and the history. The real window also holds the system prompt, auto memory and more.
- The toy shell knows six things and nothing else. It has no failing commands and no background commands.
- Every chat message and tool call is kept in the history as one short string.
- `permit` models Manual mode, one tool (`Bash`) and one deny rule, with hook answers as plain strings. It has no `auto` mode, no ask rules and no allow rules, and `fnmatch` is not Claude Code's matcher.

---

## The symptoms

These are written as reports from made-up new joiners. Each one compares the model's prediction with what the person then saw in a real Claude Code session. They describe what was seen, not the cause.

**Symptom 1.** "The model told me that a plain `claude` the next morning would still know a decision I gave in chat the day before. I tried it. The new session had no idea what I meant. It did still know the test command. When I used `claude --continue` instead, the decision was there."

**Symptom 2.** "The model told me that after `export APP_ENV=test` in one `Bash` call, the next `Bash` call would see the variable. In my session the second call printed an empty value. The model also told me that after `cd /tmp` the next `pwd` would print `/tmp`. In my session it printed the project folder. A `cd` into a subfolder of the project did carry over, in the model and in my session."

**Symptom 3.** "The model told me that pressing `Esc` twice would put everything back, including the schema change that a command had made to the shared staging database. In practice the file went back to its old content and the database stayed changed. We had to repair the table by hand."

**Symptom 4 (added 2026-11, deepening).** "Our settings file has a deny rule for `aws *` commands. A teammate then wrote a `PreToolUse` hook that returns `allow` for the clean-up script, and the model said that the script's `aws s3 rm` call would now run without a prompt. In a real session it was still blocked, with a message about the permission rule. Their other hook, which exits with code 2 on a command that an allow rule would have let through, did block it, as the model said. A hook that asked for a prompt on an `aws` command did not get a prompt either."

---

## Reproduce the symptoms (free)

```bash
python predict.py 1
python predict.py 2
python predict.py 3
python predict.py 4
```

**With the code as given**, you should see:

| Scenario | Output |
|---|---|
| 1 | `new session knows the decision: True`<br>`new session knows the test command: True`<br>`resumed session knows the decision: True`<br>`fork knows the decision: True`<br>`original knows the fork-only note: False` |
| 2 | `echo in a second call prints: 'test'`<br>`echo in the same call prints: 'test'`<br>`pwd after cd /tmp: /tmp`<br>`pwd after cd src: /tmp/src` |
| 3 | `rewind restored: app.py`<br>`app.py after rewind: 'PRICE = 10\n'`<br>`remote orders_schema after rewind: v1` |
| 4 | `no hook, aws s3 rm: blocked`<br>`hook allow, aws s3 rm: runs`<br>`hook allow, npm test: runs`<br>`hook exit 2, npm test: blocked`<br>`hook ask, aws s3 rm: blocked`<br>`no hook, npm test: prompt` |

Not every line is wrong. Part of the task is to decide which lines disagree with the lesson and which already agree.

---

## Your task

1. **Before you change any code**, copy the four output blocks above. Next to each line, write `agrees` or `disagrees` with the lesson. Cite the lesson section that tells you, as part of your write-up.
2. For each symptom, write one sentence that names the wrong belief and the line or lines of `cc_model.py` that hold it.
3. Fix the four faults in `cc_model.py`. Change as little as you can. Do not change `predict.py`. Do not remove a stated simplification.
4. Prove each fix by running the four scenarios again. Every line you marked `disagrees` must now be different, and every line you marked `agrees` must be the same as before.
5. Find which numbered common mistake in `lesson.md` each fault matches, and write down its number and the section it is in.
6. For each fault, name the step of `lab.md` in which you saw the real behaviour yourself. (For the fourth fault the lab only has a toy, not a real session. Name the step and say so.)

**A hint on scope.** One fix is larger than a line or two. Re-read what the lesson says about Bash.

Then compare your work with `solution.md`.
