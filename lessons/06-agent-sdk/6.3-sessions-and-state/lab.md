Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 6.3 Guided lab — stop an agent, restart the program, carry on

**What you build:** the lesson's `run.py`, one piece at a time. You watch the SDK write a session file, resume a session by ID, stop a run with a turn limit and with Ctrl-C, and restart it. Then you try continue and fork, and see the trap in each.

**Time:** about 90 minutes for Steps 0 to 10. Steps 11 to 19 (added 2026-11, deepening) take about 70 minutes more. Steps 11, 16, 17, 18 and 19 are free and run offline. Steps 12 to 15 call a model.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Every step from 1 onward calls a model through the Agent SDK, and calls are billed per token. The lab is about 15 short agent runs. Every script sets `max_turns` and `max_budget_usd`, so one run cannot go far past $0.25 or $0.50 (spend can pass the cap slightly). `resources.md` lists `claude-sonnet-5-5` at $2 per million input tokens and $10 per million output tokens, so short runs like these should cost cents each. The content team did not measure the cost. Watch the usage page of your account. There is no mock route for this lab, because its purpose is to see what the real SDK does. The exercise and the debug task have a free offline route.

**Keep a notes file.** Six things in this topic are not documented in the pages the content team read (or are documented in a way you should check on your own install). You will test each one and write down what you saw. Create `notes.md` now with this table. Row 10 comes from Step 4; rows 6 to 9 and 11 are added later:

```text
| # | Question                                                        | What I saw |
|---|-----------------------------------------------------------------|------------|
| 1 | Is SystemMessage.data a dictionary, and which key holds the ID?  |            |
| 2 | Does a resumed run report the same session ID as the original?   |            |
| 3 | Does num_turns start again on a resumed run, or carry over?      |            |
| 4 | After Ctrl-C mid-task, does resume work? What did the agent do?  |            |
| 5 | Does resume work from a different folder?                        |            |
| 10 | Exact text of the error line after error_max_turns (prefix?)     |            |
```

---

## Step 0 — Setup

**Do this**

1. Check your Python version. The SDK needs Python 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment. A folder named `work/` inside this topic folder is fine. Use a folder that holds nothing else, because the agent will edit files in it.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   pip install claude-agent-sdk
   ```

3. Set `ANTHROPIC_API_KEY` in your shell, as in 6.1: `export ANTHROPIC_API_KEY=your-api-key` (key from the Claude Console; quickstart). Do not write the key into any file. The SDK does not load `.env` files.

4. Confirm the key is visible, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

5. Create `utils.py`, the file the agent will work on. It is synthetic.

   ```python
   def calculate_average(numbers):
       total = 0
       for num in numbers:
           total += num
       return total / len(numbers)


   def get_user_name(user):
       return user["name"].upper()


   def clamp(value, low, high):
       return max(low, min(value, high))


   def word_count(text):
       return len(text.split())


   def celsius_to_fahrenheit(celsius):
       return celsius * 9 / 5 + 32


   def is_even(number):
       return number % 2 == 0


   def initials(full_name):
       return "".join(part[0].upper() for part in full_name.split())


   def percent(part, whole):
       return 100 * part / whole
   ```

6. Keep a clean copy outside the working folder, so the agent cannot find and edit it.

   ```bash
   cp utils.py ../utils_backup.py
   ```

**You should see:** Python 3.10 or higher, an install with no errors, and `key set`.

**Why:** the SDK bundles the Claude Code binary, so there is nothing else to install. The backup matters because a session does not save or restore files. You will reset `utils.py` by hand several times.

---

## Step 1 — A session is saved without asking

**Do this.** Create `ask.py`. It asks one question and prints the session ID. If you give it a session ID as a second argument, it resumes that session.

```python
import asyncio
import sys

from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage

QUESTION = sys.argv[1]
OLD_ID = sys.argv[2] if len(sys.argv) > 2 else None


async def main():
    extra = {"resume": OLD_ID} if OLD_ID else {}
    options = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        allowed_tools=["Read", "Glob", "Grep"],
        max_turns=5,
        max_budget_usd=0.25,
        **extra,
    )
    session_id = None
    try:
        async for message in query(prompt=QUESTION, options=options):
            if isinstance(message, ResultMessage):
                session_id = message.session_id
                if message.subtype == "success":
                    print(message.result)
                else:
                    print(f"Stopped: {message.subtype}")
    except Exception as error:
        print(f"Session ended with an error: {error}")
    print(f"Session ID: {session_id}")


asyncio.run(main())
```

Run it:

```bash
python ask.py "List the function names in utils.py. Do not change anything."
```

Copy the session ID it prints. Then find the session file. The first command builds the folder name from your working directory.

```bash
SESSION_DIR=~/.claude/projects/$(python -c "import os, re; print(re.sub(r'[^a-zA-Z0-9]', '-', os.getcwd()))")
ls "$SESSION_DIR"
```

Look at the start of the file whose name is your session ID:

```bash
head -c 600 "$SESSION_DIR"/<your-session-id>.jsonl
```

**You should see:** the eight function names, then `Session ID:` with a long ID. `ls` shows one file named `<that ID>.jsonl`. The first 600 characters are JSON, and somewhere in the file is your own question.

**Why:** the SDK writes the session to disk automatically. You did not ask for it. The file lives at `~/.claude/projects/<encoded-cwd>/<session-id>.jsonl`, where the encoded cwd is your absolute working directory with every non-alphanumeric character replaced by `-`. The file holds your prompt, the tool calls and the tool results, so it contains the contents of files the agent read. Treat it as sensitive.

**If `ls` finds nothing:** run `ls ~/.claude/projects/` and look for a name that ends with your folder name. If the environment variable `CLAUDE_CONFIG_DIR` is set, look under `$CLAUDE_CONFIG_DIR/projects/` instead. `SESSION_DIR` is a shell variable, so set it again if you open a new terminal. If the encoded name is over 200 characters, Claude Code truncates it and appends a hash; match on the first 200 characters with `ls` (for example `ls -d ~/.claude/projects/<first-200-characters>*`). This also affects the `SESSION_DIR` one-liner here and in Step 15, which builds the full name and so finds nothing for a long path (CLI sessions page).

---

## Step 2 — Two calls do not share history, unless you resume

**Do this.** Ask a question that only makes sense with history. First with no ID:

```bash
python ask.py "Before this message, what did I ask you? If nothing, say 'nothing'."
```

Then with the ID from step 1:

```bash
python ask.py "Before this message, what did I ask you? If nothing, say 'nothing'." <your-session-id>
```

**You should see:** the first run answers `nothing`, or says there is no earlier message, and prints a different session ID. The second run says you asked for the function names in `utils.py`. `ls "$SESSION_DIR"` now shows at least two files.

**Why:** each Python `query()` call creates a new session by default. `resume=<id>` reopens one specific session, and your new prompt becomes the next message in that conversation.

**Write in `notes.md`, row 2:** did the second run print the same session ID as step 1, or a new one? The docs say fork makes a new ID "instead of continuing the original session", which suggests resume keeps the ID. It is not stated directly, so record what you saw.

---

## Step 3 — Find the session ID at the start of the stream

**Do this.** Create `peek.py`.

```python
import asyncio

from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage, SystemMessage


async def main():
    options = ClaudeAgentOptions(model="claude-sonnet-5-5", max_turns=3, max_budget_usd=0.25)
    try:
        async for message in query(prompt="Reply with the single word ok.", options=options):
            if isinstance(message, SystemMessage):
                print("SystemMessage subtype:", getattr(message, "subtype", "?"))
                print("  data type:", type(message.data).__name__)
                if isinstance(message.data, dict):
                    print("  data keys:", sorted(message.data))
                    print("  data.get('session_id'):", message.data.get("session_id"))
            if isinstance(message, ResultMessage):
                print("ResultMessage session_id:", message.session_id)
    except Exception as error:
        print(f"Session ended with an error: {error}")


asyncio.run(main())
```

Run it:

```bash
python peek.py
```

**You should see:** a `SystemMessage` with subtype `init` before any `AssistantMessage` or the result (hook lifecycle messages can arrive before it), then at the end `ResultMessage session_id:` with an ID. If the lesson's reading is right, `data type` is `dict`, `session_id` is one of the keys, and the two IDs are equal. You may also see other system messages, some of them after the result.

**Why:** the ID is on every result message, but it also arrives earlier, on the init `SystemMessage`. In Python it is nested inside `SystemMessage.data`. A hard kill yields no result message, so the early copy is the only one you can save in that case.

**Write in `notes.md`, row 1:** is `data` a dictionary, and which key holds the ID? The lesson's code uses `message.data.get("session_id")`. If you saw something different, use what you saw in every later step, and note it for the exercise.

---

## Step 4 — Run 1: stop at the turn limit and save the state

**Do this.** Create `run.py`. This is the lesson's script, unchanged.

```python
import asyncio, json, pathlib
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage, SystemMessage

STATE = pathlib.Path("state.json")
TASK = "Add a docstring to every function in utils.py, one function at a time."
RESUME_PROMPT = ("You were stopped part-way through the task. Check the current "
                 "state of the files first. Then finish. Do not redo finished work.")

def save(session_id, status):
    STATE.write_text(json.dumps({"session_id": session_id, "status": status}))

async def main():
    state = json.loads(STATE.read_text()) if STATE.exists() else {}
    if state.get("status") == "success":
        print("Task already finished.")
        return
    old_id = state.get("session_id")
    extra = {"resume": old_id} if old_id else {}
    options = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        allowed_tools=["Read", "Edit", "Glob", "Grep"],
        max_turns=20 if old_id else 3,
        max_budget_usd=0.50,
        **extra,
    )
    sid = None
    try:
        async for message in query(prompt=RESUME_PROMPT if old_id else TASK, options=options):
            if sid is None and isinstance(message, SystemMessage):
                sid = message.data.get("session_id")
                if sid: save(sid, "running")
            if isinstance(message, ResultMessage):
                sid = message.session_id
                save(sid, message.subtype)
                if message.subtype == "success":
                    print(message.result)
    except Exception as error:
        print(f"Session ended with an error: {error}")

asyncio.run(main())
```

Now add three small things so that you can see what the agent does. They do not change the logic.

1. Add `AssistantMessage` to the import line.
2. Directly under the `async for` line, add:

   ```python
               if isinstance(message, AssistantMessage):
                   for block in message.content:
                       if hasattr(block, "name"):
                           print(f"Tool: {block.name}")
   ```

3. Directly under `save(sid, message.subtype)`, add:

   ```python
                   print(f"Turns: {message.num_turns}")
                   if message.total_cost_usd is not None:
                       print(f"Cost: ${message.total_cost_usd:.4f}")
   ```

Run it, then look at the state and at the file:

```bash
python run.py
cat state.json
grep -o '"""' utils.py | wc -l
```

**You should see:** a few `Tool:` lines, a `Turns:` line, then a line that starts with `Session ended with an error: Claude Code returned an error result:`, followed by the CLI's own report (for example a turn-limit message). The prefix is what Python SDK 0.2.140 and later produce, and `resources.md` records 0.2.189 as current. With an older SDK (check `pip show claude-agent-sdk`) the error is a plain `Exception` and the line has no such prefix. `state.json` holds a session ID and `"status": "error_max_turns"`. The `grep` count is less than 16. Each docstring has an opening and a closing `"""`, so 16 would mean all eight functions are done.

**Why:** three things happened in order. The result message arrived with subtype `error_max_turns`. It has no `result`, but it has `session_id`, so the script saved the ID and the subtype. Then `query()` raised an error, and the `except` caught it. From Python SDK 0.2.140 that error is a `ResultError` (a plain `Exception` before), its message starts `Claude Code returned an error result:`, and `ResultError.session_id` carries the ID. Sources: the "Claude Code returned an error result" section of the troubleshooting page and `ResultError` in the Python reference, both listed in `resources.md`; see also lesson section 3.14. If the `save` call were after the loop and not inside it, the raise would have skipped it.

**Write in `notes.md`, row 10:** copy the exact text of the line you saw, including whether the prefix is there.

**If the run finished and printed an answer:** the task fitted inside 3 turns. Reset with `cp ../utils_backup.py utils.py` and `rm state.json`, change the `3` to `2`, and run again.

---

## Step 5 — Run 2: restart the program and resume

**Do this.** Run the same script again. Change nothing.

```bash
python run.py
cat state.json
grep -c "def " utils.py
grep -o '"""' utils.py | wc -l
```

Then open `utils.py` and read it.

**You should see:** `Tool:` lines that start with a `Read`, then edits, then a final answer and a cost line. `state.json` now has `"status": "success"`. The counts are 8 and 16. The counts cannot show that no function has two docstrings, so check by eye in `utils.py` that each `def` is followed by exactly one docstring.

**Why:** the program started with empty variables. `state.json` told it which session was its own and that the last run did not succeed. `resume=<that ID>` gave the agent its earlier history. The limit was higher, which is the documented way to recover from `error_max_turns`. The resume prompt told the agent to check the files first, because the session remembers the conversation and not the disk.

**Write in `notes.md`, row 3:** compare the `Turns:` line of run 1 and run 2. Did the count start again, or carry on from run 1? This is not documented.

---

## Step 6 — Run 3: a finished task is not run again

**Do this.**

```bash
python run.py
```

**You should see:** `Task already finished.` and nothing else. It returns at once.

**Why:** the script stored the last subtype next to the ID and stops early when it is `success`. Without that check, every start would resume the session and pay for a run with nothing to do. This check is your own state, not an SDK feature.

---

## Step 7 — A real kill with Ctrl-C

The turn limit is a tidy stop: a result message arrives. A killed process is not tidy. Test it for real.

**Do this**

1. Reset the task.

   ```bash
   cp ../utils_backup.py utils.py
   rm state.json
   ```

2. In `run.py`, change `max_turns=20 if old_id else 3` to `max_turns=20 if old_id else 20`, so that the first run does not stop by itself.

3. Run `python run.py`. When you see the second `Tool: Edit` line, press Ctrl-C.

4. Look at what is left.

   ```bash
   cat state.json
   grep -o '"""' utils.py | wc -l
   ```

5. Run `python run.py` again and watch.

**You should see:** after Ctrl-C, most likely a Python traceback that ends in `KeyboardInterrupt`. The `except Exception` line does not print, because Ctrl-C is not an ordinary exception. `state.json` holds an ID with `"status": "running"`. Some functions have docstrings and some do not. On the second run, the script passes that ID to `resume`.

What happens next is the experiment. The pages the content team read do not say what a killed process leaves in the session file, or how resume behaves if the kill landed in the middle of a tool call.

**Why:** no result message arrived, so the only ID you have is the one saved at the init message. That early save is the reason `state.json` exists at all. Without it you would have had no ID.

**Write in `notes.md`, row 4:** did the resume work? Did the agent check the file first? Did it repeat any edit (a count above 16, or a function with two docstrings)? Did you see an error?

**If the resume failed** with `Session ended with an error: ...` on every start: this is the missing fallback the lesson names in "What this prototype does not do". Recover by hand: `rm state.json` and run again. A fresh session starts and the agent finds the half-edited file. You build the automatic version of this fallback in the exercise.

**Then restore** the line to `max_turns=20 if old_id else 3`.

---

## Step 8 — Continue, and why it is risky

**Do this.** Create `cont.py`.

```python
import asyncio

from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage


async def main():
    options = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        continue_conversation=True,
        allowed_tools=["Read", "Glob", "Grep"],
        max_turns=5,
        max_budget_usd=0.25,
    )
    try:
        async for message in query(
            prompt="In one sentence, what have I asked you to do in this conversation?",
            options=options,
        ):
            if isinstance(message, ResultMessage):
                print(f"Session ID: {message.session_id}")
                if message.subtype == "success":
                    print(message.result)
    except Exception as error:
        print(f"Session ended with an error: {error}")


asyncio.run(main())
```

Run it straight after step 7:

```bash
python cont.py
```

Now start an unrelated session, and run `cont.py` again:

```bash
python ask.py "Reply with the single word ok."
python cont.py
```

**You should see:** the first `cont.py` run talks about docstrings in `utils.py`. The second talks about replying "ok". Nothing in `cont.py` changed between the two runs.

**Why:** continue finds the most recent session in the current directory. It needs no ID, which is convenient when the app runs one conversation at a time. But "most recent" is whatever ran last. As soon as a second session exists in the folder, continue may pick the wrong one. With several sessions, use `resume` with the specific ID.

---

## Step 9 — Fork a session

**Do this.** Create `fork.py`. It reads the docstring session's ID from `state.json` and forks it.

```python
import asyncio
import json

from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage

session_id = json.load(open("state.json"))["session_id"]


async def main():
    forked_id = None
    try:
        async for message in query(
            prompt=("Instead of docstrings, describe in three bullet points how you "
                    "would add type hints to utils.py. Do not edit any file."),
            options=ClaudeAgentOptions(
                model="claude-sonnet-5-5",
                resume=session_id,
                fork_session=True,
                allowed_tools=["Read"],
                max_turns=5,
                max_budget_usd=0.25,
            ),
        ):
            if isinstance(message, ResultMessage):
                forked_id = message.session_id  # The fork's ID, distinct from session_id
                if message.subtype == "success":
                    print(message.result)
    except Exception as error:
        print(f"Session ended with an error: {error}")
    print(f"Original: {session_id}")
    print(f"Fork:     {forked_id}")


asyncio.run(main())
```

Run it, then ask the original session what it remembers:

```bash
python fork.py
ls "$SESSION_DIR"
python ask.py "Before this message, what was the last thing I asked you about?" <original-id>
```

**You should see:** three bullet points about type hints. `Fork:` shows a different ID from `Original:`, and `ls` shows a file for it. The answer from the original session does not mention type hints.

**Why:** `resume=<id>` plus `fork_session=True` copies the original's history into a new session and continues in the copy. The original is unchanged, so you can still resume it. A fork branches the history, not the files. The prompt said "Do not edit any file" and the tool list was `Read` only, because any edit made by a fork is real and every session in this folder would see it.

---

## Step 10 (optional) — Resume from another folder

**Do this.**

```bash
mkdir ../elsewhere && cd ../elsewhere
python ../work/ask.py "Before this message, what was the last thing I asked you about?" <original-id>
cd ../work
```

**You should see:** one of two things. Either the agent answers from its history, or you see `Session ended with an error: ...` and `Session ID: None`.

**Why:** the session file must exist on the current machine. From Claude Code v2.1.223 the lookup searches beyond the current project directory. Before that version it was scoped to the current project directory and its git worktrees, and an SDK that bundles an older CLI still behaves that way. The second outcome also shows a failure with no result message: no ID reaches your code at all. The safe habit is to resume from the original working directory.

**Write in `notes.md`, row 5.**

---

## Steps 11 to 19 (added 2026-11, deepening)

These steps practise lesson sections 3.9 to 3.17, samples 5.2 to 5.6 and the session-store rules in section 6. Run them in the same `work/` folder, with the virtual environment active.

**Cost for these steps.** Steps 12 to 15 each make one or two short agent runs. Every script sets `max_turns` and `max_budget_usd` (at most $0.50 for a run; spend can pass the cap slightly). At the price in `resources.md` for `claude-sonnet-5-5`, runs this small should cost cents. The content team did not measure it. Steps 11, 16, 17, 18 and 19 make no model call and cost nothing.

**Add five more rows to `notes.md`.** These are also not documented in the pages the content team read.

```text
| # | Question                                                                      | What I saw |
|---|-------------------------------------------------------------------------------|------------|
| 6 | After SIGTERM and the interrupt, what status and terminal_reason were saved?   |            |
| 7 | After kill -9 (SIGKILL): is there a state file, and does every JSONL line parse? |          |
| 8 | After a kill, is a claude process still running (check with ps)?               |            |
| 9 | Does the last uuid of a forked session equal the branch point you gave?        |            |
| 11 | Step 13: did the empty-prompt stream end on its own (no timeout)?              |            |
```

---

### Step 11 (added 2026-11, deepening) — Look at your sessions without a model call (free)

**Do this.** Create `inspect_sessions.py`. It uses the helper functions from lesson section 3.11. The Python reference (listed in `resources.md`) shows the import `from claude_agent_sdk import list_sessions, get_session_messages` and lists `get_session_info`, `rename_session`, `tag_session` and `fork_session` as functions of the same package. If you get an `ImportError`, check your SDK version against that page.

```python
import os
import uuid

from claude_agent_sdk import (
    get_session_info, get_session_messages, list_sessions, rename_session, tag_session,
)

HERE = os.getcwd()

sessions = list_sessions(directory=HERE, limit=20)
print(f"{len(sessions)} sessions found for this folder")
for s in sessions:
    print(" ", s.session_id, "|", s.summary, "|", s.first_prompt, "|", s.tag)

newest = max(sessions, key=lambda s: s.last_modified)  # last_modified is milliseconds since the epoch
print("newest:", newest.session_id)

tag_session(newest.session_id, "lab-6-3", directory=HERE)
rename_session(newest.session_id, "Lab 6.3 newest session", directory=HERE)
info = get_session_info(newest.session_id, directory=HERE)
print("after tag and rename:", info.custom_title, "|", info.tag)

messages = get_session_messages(newest.session_id, directory=HERE)
print(f"{len(messages)} messages; first six:")
for m in messages[:6]:
    print(" ", m.type, m.uuid)

attempts = {
    "not a UUID": lambda: rename_session("not-a-uuid", "x", directory=HERE),
    "empty title": lambda: rename_session(newest.session_id, "", directory=HERE),
    "unknown session": lambda: rename_session(str(uuid.uuid4()), "x", directory=HERE),
}
for label, attempt in attempts.items():
    try:
        attempt()
        print(label, "-> no error")
    except (ValueError, FileNotFoundError) as error:
        print(label, "->", type(error).__name__)

tag_session(newest.session_id, None, directory=HERE)  # None clears the tag
print("tag cleared:", get_session_info(newest.session_id, directory=HERE).tag)
```

```bash
python inspect_sessions.py
```

**You should see:** a count of the sessions you made in steps 1 to 9, one line per session (the IDs and prompts are yours), then the newest ID, then `after tag and rename: Lab 6.3 newest session | lab-6-3`. Then a count of messages and six lines that start with `user` or `assistant` followed by a UUID. The last four lines are:

```text
not a UUID -> ValueError
empty title -> ValueError
unknown session -> FileNotFoundError
tag cleared: None
```

**Why:** these functions read the session files you looked at in step 1. They make no model call. `list_sessions` and `get_session_messages` are synchronous, so there is no `await`. The `uuid` on each message is the value you will give to `resume_session_at` or `up_to_message_id` in step 12. The three error lines match the documented behaviour of `rename_session`. The reference lists no local delete function, so this script cannot delete anything. Note that `rename_session` writes a title into the session file. It is harmless here.

**If a line differs:** write down what you saw. The pages read do not give the sort order of `list_sessions`, which is why the script uses `max(..., key=last_modified)`.

---

### Step 12 (added 2026-11, deepening) — Branch from an earlier message

**Do this.** Create `branch.py`. It uses the session ID in `state.json` (the docstring session from steps 4 to 7). Part 1 is free. Part 2 makes one short model call. `resume_session_at` needs Python SDK 0.2.137 or later. Check with `pip show claude-agent-sdk` and upgrade with `pip install --upgrade claude-agent-sdk` if the option is not recognised.

```python
import asyncio
import json
import os

from claude_agent_sdk import (
    ClaudeAgentOptions, ResultMessage, get_session_messages, query,
)
from claude_agent_sdk import fork_session as fork_session_helper

HERE = os.getcwd()
session_id = json.load(open("state.json"))["session_id"]

messages = get_session_messages(session_id, directory=HERE)
assistant = [m for m in messages if m.type == "assistant"]
print(f"{len(messages)} messages, {len(assistant)} from the assistant")
branch_point = assistant[0].uuid

# Part 1 (free): the helper copies the session up to a message.
forked = fork_session_helper(
    session_id, directory=HERE, up_to_message_id=branch_point, title="lab branch"
)
copied = get_session_messages(forked.session_id, directory=HERE)
print("helper fork:", forked.session_id)
print(f"  {len(copied)} messages; last uuid equals the branch point: "
      f"{copied[-1].uuid == branch_point}")


# Part 2 (one short model call): resume only up to that message, in a new fork.
async def main():
    options = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        resume=session_id,
        resume_session_at=branch_point,
        fork_session=True,
        allowed_tools=["Read"],
        max_turns=3,
        max_budget_usd=0.25,
    )
    try:
        async for message in query(
            prompt="In one sentence, what is the last thing you did in this conversation? "
                   "Do not edit any file.",
            options=options,
        ):
            if isinstance(message, ResultMessage):
                print("resume_session_at fork:", message.session_id)
                if message.subtype == "success":
                    print(message.result)
    except Exception as error:
        print(f"Session ended with an error: {error}")


asyncio.run(main())
```

```bash
python branch.py
```

**You should see:** a message count, then `helper fork:` with a new ID, and a shorter message count than the original. Then a second new ID from the `resume_session_at` run, and a one-sentence answer that talks about the early part of the task only, not about the later docstrings. The exact sentence depends on which message was the branch point.

**Why:** `resume_session_at` loads the conversation only up to and including the message with that UUID. With `fork_session=True` the result is a new session, so the original is untouched. The `fork_session()` helper does the same copy without any model call. A fork branches the history, not the files: the prompt said "Do not edit any file" and the tool list is `Read` only, as in step 9. That the `uuid` from `get_session_messages` is the right value for `resume_session_at` is our reading of the docs, and this step tests it.

**Write in `notes.md`, row 9:** is the last UUID of the helper's fork equal to `branch_point`? The docs say a fork against a store remaps message UUIDs. They do not say what a local fork does.

---

### Step 13 (added 2026-11, deepening) — Checkpoint a file edit, then rewind it

**Do this.** Create `rewind.py`. It follows sample 5.2. Differences: it collects only user messages that start a turn, it rewinds from inside the loop with a flag (no `break`), and it checks the result. **The flag-instead-of-break change is untested.** The docs' sample uses `break` straight after `rewind_files()`. We replaced it because the Python reference warns against `break`, but this makes the loop rely on the resumed empty-prompt stream ending by itself, and no page the content team read says that an empty prompt yields a `ResultMessage`. So the loop runs under a 60-second timeout, and the script prints whether the stream ended on its own. The resumed options also set `max_turns` and `max_budget_usd`, like every other script in this lab. The agent can only read and edit, so every change is a tracked change.

```python
import asyncio
import pathlib

from claude_agent_sdk import ClaudeAgentOptions, ClaudeSDKClient, ResultMessage, UserMessage

TARGET = pathlib.Path("utils.py")


def first_line():
    return TARGET.read_text().splitlines()[0]


async def main():
    before = first_line()
    print("before:     ", before)
    options = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        allowed_tools=["Read", "Edit"],
        permission_mode="acceptEdits",
        enable_file_checkpointing=True,
        extra_args={"replay-user-messages": None},  # needed to see the UUIDs
        max_turns=6,
        max_budget_usd=0.25,
    )
    checkpoints, session_id = [], None
    async with ClaudeSDKClient(options) as client:
        await client.query(
            "Add the comment '# checked' as the very first line of utils.py. Change nothing else."
        )
        async for message in client.receive_response():
            if (isinstance(message, UserMessage) and message.uuid
                    and message.tool_use_result is None
                    and message.parent_tool_use_id is None):
                checkpoints.append(message.uuid)  # only turn-starting user messages
            if isinstance(message, ResultMessage):
                session_id = message.session_id
    print("checkpoints:", len(checkpoints))
    print("after edit: ", first_line())
    if not checkpoints:
        print("No checkpoint UUID was captured, so there is nothing to rewind to. "
              "Check that extra_args has 'replay-user-messages' and that the filter is not too strict.")
        return

    rewound = False

    async def rewind_pass(client):
        nonlocal rewound
        async for message in client.receive_response():
            if not rewound:  # rewind from INSIDE the loop
                await client.rewind_files(checkpoints[0])
                rewound = True

    resumed = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        enable_file_checkpointing=True,
        resume=session_id,
        max_turns=3,
        max_budget_usd=0.25,
    )
    async with ClaudeSDKClient(resumed) as client:
        await client.query("")  # an empty prompt opens the connection
        try:
            await asyncio.wait_for(rewind_pass(client), timeout=60)
            print("resumed stream ended on its own: True")
        except asyncio.TimeoutError:
            print("resumed stream ended on its own: False (gave up after 60 s)")
    print("after rewind:", first_line())
    print("restored:    ", first_line() == before)


asyncio.run(main())
```

```bash
head -n 1 utils.py
python rewind.py
```

**You should see:** `before:` and `after rewind:` show the same first line (for example `def calculate_average(numbers):`), `after edit:` shows `# checked`, `checkpoints:` is at least 1, a line `resumed stream ended on its own: True` appears (or `False`, which you write in `notes.md` row 11; the rewind may still have worked), and the last line is `restored:     True`. If `checkpoints:` is 0 the script stops with a clear message instead of an `IndexError`.

**Why:** with `enable_file_checkpointing=True` the SDK backs a file up before the Edit tool changes it. `replay-user-messages` puts the `UserMessage` objects, with their UUIDs, into the stream. The filter keeps only messages that start a turn, because tool-result messages also have a UUID that is not a checkpoint. The second client resumes the finished session with an empty prompt, and checkpointing must be enabled on it too. `rewind_files` is called inside the response loop, because the connection closes when the loop ends. The session history still says the edit happened. Rewind restores files only.

**Optional experiments** (each one means editing `rewind.py` and running it again, so each makes one more short model call):

1. Move the `rewind_files(...)` call below the `async for` loop. The lesson says to expect `ProcessTransport is not ready for writing`. Write the text you see.
2. Collect a UUID from a tool-result message by removing the two `is None` conditions, and rewind to the last one. The lesson says to expect `No file checkpoint found for this message`, though that text has other causes too.
3. Remove `enable_file_checkpointing=True` from the second client only. The lesson says to expect `File rewinding is not enabled`.

Put the file back by hand with `cp ../utils_backup.py utils.py` after you finish.

---

### Step 14 (added 2026-11, deepening) — Interrupt, and why you must drain

**Do this.** Create `stop.py`. It follows sample 5.3. The task runs only `sleep` and `echo` style commands. The `nodrain` argument skips the drain loop so you can see the mistake.

```python
import asyncio
import sys

from claude_agent_sdk import ClaudeAgentOptions, ClaudeSDKClient, ResultMessage

DRAIN = "nodrain" not in sys.argv


async def main():
    options = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        allowed_tools=["Bash"],
        permission_mode="acceptEdits",
        max_turns=6,
        max_budget_usd=0.25,
    )
    async with ClaudeSDKClient(options=options) as client:
        await client.query("Count from 1 to 100 slowly, using the bash sleep command")
        await asyncio.sleep(2)
        await client.interrupt()
        if DRAIN:
            async for message in client.receive_response():
                if isinstance(message, ResultMessage):
                    print(f"interrupted turn: terminal_reason={message.terminal_reason!r}")
        await client.query("Just say hello instead")
        async for message in client.receive_response():
            if isinstance(message, ResultMessage):
                print(f"result: subtype={message.subtype} terminal_reason={message.terminal_reason!r}")
                if message.subtype == "success":
                    print("answer:", message.result)


asyncio.run(main())
```

```bash
python stop.py
python stop.py nodrain
```

**You should see:** in the first run, a line `interrupted turn: terminal_reason='aborted_streaming'` (or `'aborted_tools'`), then a `result:` line with `subtype=success` and an `answer:` line that says hello. In the second run, the first `result:` line is most likely the interrupted turn's (a `terminal_reason` of `aborted_...`, no `answer:` line), not the answer to your new question.

**Why:** `interrupt()` stops the turn but "does not clear the message buffer". The interrupted turn's messages, including its `ResultMessage`, stay in the stream. Without the drain loop, the next `receive_response()` hands you the old turn first. This is mistake 16 in `lesson.md`.

**If the second run still shows the answer:** write down what you saw. The docs say the buffer is not cleared; they do not say how much is left in every timing.

---

### Step 15 (added 2026-11, deepening) — Shut down on SIGTERM, then compare with a hard kill

This step tests what the lesson says the docs do not: how the SDK behaves on a signal, and what a killed process leaves behind.

**Do this.** First reset the task: `cp ../utils_backup.py utils.py`. Create `term.py`. It is sample 5.4 with the options a real run needs (tools, a budget) and a pid line.

```python
import asyncio
import json
import os
import pathlib
import signal

from claude_agent_sdk import (
    AssistantMessage, ClaudeAgentOptions, ClaudeSDKClient, ResultMessage,
)

STATE = pathlib.Path("state_term.json")


async def consume(client, state):
    async for m in client.receive_response():
        if isinstance(m, AssistantMessage):
            for block in m.content:
                if hasattr(block, "name"):
                    print(f"Tool: {block.name}", flush=True)
        if isinstance(m, ResultMessage):
            state.update(session_id=m.session_id, status=m.subtype,
                         terminal_reason=m.terminal_reason)


async def main(task):
    print("pid", os.getpid(), flush=True)
    state, stop = {}, asyncio.Event()
    asyncio.get_running_loop().add_signal_handler(signal.SIGTERM, stop.set)
    options = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        allowed_tools=["Read", "Edit"],
        max_turns=20,
        max_budget_usd=0.50,
    )
    async with ClaudeSDKClient(options) as client:
        await client.query(task)
        consumer = asyncio.create_task(consume(client, state))
        waiter = asyncio.create_task(stop.wait())
        await asyncio.wait({consumer, waiter}, return_when=asyncio.FIRST_COMPLETED)
        waiter.cancel()
        if stop.is_set() and not consumer.done():
            print("SIGTERM received: interrupting and draining", flush=True)
            await client.interrupt()  # then drain the interrupted turn
            await consumer
    STATE.write_text(json.dumps(state))
    print("saved:", state)


asyncio.run(main("Add a docstring to every function in utils.py, one function at a time."))
```

Test 1, a graceful stop. Use two terminals.

```bash
# terminal A (in work/, venv active)
rm -f state_term.json
python term.py
# terminal B, after you see two or three "Tool:" lines (use the pid that terminal A printed)
pgrep -P <pid>                          # the SDK's child process(es); write the PID(s) down
ps -o pid,ppid,command -p <child-pid>   # confirm it is the claude process
kill -TERM <pid>
# terminal A again, when the program has ended
cat state_term.json
ps -o pid,ppid,command -p <child-pid>   # only the header line means the child is gone
```

Test 2, a hard kill. Reset with `cp ../utils_backup.py utils.py` and `rm -f state_term.json`, run `python term.py` again, and from terminal B run `kill -KILL <pid>` (this is `kill -9`). Then:

Before you send the kill, run `pgrep -P <pid>` in terminal B again and write down the child PID. Do not use `ps aux | grep claude` for this check: it also matches your own Claude Code CLI or desktop app, and would record a false "still running". After the kill, a surviving child shows a `ppid` of 1 (or of another process that adopted it).

```bash
ls state_term.json
ps -o pid,ppid,command -p <child-pid>   # only the header line means the child is gone
SESSION_DIR=~/.claude/projects/$(python -c "import os, re; print(re.sub(r'[^a-zA-Z0-9]', '-', os.getcwd()))")
LATEST=$(ls -t "$SESSION_DIR"/*.jsonl | head -n 1)
tail -c 300 "$LATEST"
python -c "import json, sys; lines = open(sys.argv[1]).read().splitlines(); [json.loads(x) for x in lines]; print('all', len(lines), 'lines parse')" "$LATEST"
```

**You should see (test 1):** `SIGTERM received: interrupting and draining`, then a `saved:` line, and `state_term.json` holding a `session_id`, a `status` and a `terminal_reason`. Expect a `terminal_reason` of `aborted_streaming` or `aborted_tools` if the interrupt landed mid-turn, but the docs do not say which subtype goes with it, so record it in row 6.

**You should see (test 2):** most likely no `state_term.json` at all, because this script writes its state only at the end. That is the reason `run.py` saves the ID at the init message. For the JSONL check, the lesson cannot tell you the outcome. Record in rows 7 and 8: did every line parse, was the tail line complete, and was the child PID you recorded still running (row 8).

Then see whether the killed session can be resumed. Take the newest file name as the ID (remove `.jsonl`) and run:

```bash
python ask.py "In one sentence, what were you doing before this message?" <that-id>
```

**Why:** the docs promise that sessions are saved continuously and that a tool running at the time of a crash is not re-run. They do not describe SIGTERM or SIGINT handling by the SDK. The handler here is ordinary asyncio, and `interrupt()` plus the drain are the documented calls. Our assembly may fail, and the point of this step is to write down what it does.

**Clean up:** `cp ../utils_backup.py utils.py`. If `ps -p` showed your recorded child PID still alive, stop it yourself with `kill <that pid>`. Do not kill any other `claude` process.

---

### Step 16 (added 2026-11, deepening) — An idempotency ledger for a side effect (free, offline)

**Do this.** Create `ledger_demo.py`. It is sample 5.5 plus a simulated crash. No model is called.

```python
import json
import pathlib

LEDGER = pathlib.Path("ledger.json")


def _read():
    return json.loads(LEDGER.read_text()) if LEDGER.exists() else {}


def run_once(key, action):
    """key: a business key such as 'refund:order-1042'."""
    ledger = _read()
    entry = ledger.get(key)
    if entry and entry["status"] == "done":
        return entry["result"]  # already done: do not repeat
    if entry and entry["status"] == "started":
        raise RuntimeError(f"{key}: started but not confirmed. Check the outside world first.")
    ledger[key] = {"status": "started"}
    LEDGER.write_text(json.dumps(ledger))
    result = action()
    ledger[key] = {"status": "done", "result": result}
    LEDGER.write_text(json.dumps(ledger))
    return result


sent = []  # stands in for the outside world


def refund(order):
    def action():
        sent.append(order)
        return f"refunded {order}"
    return action


def crashing():
    sent.append("order-2001")  # the side effect happens...
    raise RuntimeError("Simulated crash after the side effect")  # ...then the process 'dies'


LEDGER.unlink(missing_ok=True)
print(run_once("refund:order-1042", refund("order-1042")))
print(run_once("refund:order-1042", refund("order-1042")))
print("refunds actually sent:", sent)

try:
    run_once("refund:order-2001", crashing)
except RuntimeError as error:
    print("crash:", error)
try:
    run_once("refund:order-2001", refund("order-2001"))
except RuntimeError as error:
    print("blocked:", error)
print("refunds actually sent:", sent)
print(json.dumps(json.loads(LEDGER.read_text()), indent=2))
```

```bash
python ledger_demo.py
```

**You should see:**

```text
refunded order-1042
refunded order-1042
refunds actually sent: ['order-1042']
crash: Simulated crash after the side effect
blocked: refund:order-2001: started but not confirmed. Check the outside world first.
refunds actually sent: ['order-1042', 'order-2001']
{
  "refund:order-1042": {
    "status": "done",
    "result": "refunded order-1042"
  },
  "refund:order-2001": {
    "status": "started"
  }
}
```

**Why:** the second call for order 1042 returns the saved result and sends nothing, so a resumed agent that repeats the call does no harm. For order 2001 the side effect happened but the `done` record did not, so the ledger says `started`. The code refuses to run it again, because it cannot know whether the refund went out. Here it did, and the code was right to stop. A human or an outside check settles it. This is our design, not an SDK feature. Its weakness is the plain JSON file: a crash during `write_text` can corrupt it, and two processes can race. You fix the first weakness in the extra exercise part.

---

### Step 17 (added 2026-11, deepening) — Archive a transcript before compaction (free, offline)

**Do this.** You cannot make compaction happen cheaply, so test the callback from lesson sample 5.6 by calling it yourself with a made-up hook input. Create `archive_demo.py`.

```python
import asyncio
import pathlib
import shutil
import time

ARCHIVE = pathlib.Path("transcript_archive")


async def archive_transcript(input_data, tool_use_id, context):
    src = pathlib.Path(input_data["transcript_path"])
    ARCHIVE.mkdir(exist_ok=True)
    name = f"{input_data['session_id']}-{input_data['trigger']}-{time.time_ns()}.jsonl"
    shutil.copy2(src, ARCHIVE / name)
    return {}  # no decision: let compaction go ahead


shutil.rmtree(ARCHIVE, ignore_errors=True)
fake = pathlib.Path("fake_transcript.jsonl")
fake.write_text('{"type": "user", "note": "synthetic line 1"}\n'
                '{"type": "assistant", "note": "synthetic line 2"}\n')
event = {
    "hook_event_name": "PreCompact",
    "session_id": "s-demo",
    "transcript_path": str(fake),
    "cwd": ".",
    "trigger": "auto",
    "custom_instructions": None,
}
print("returned:", asyncio.run(archive_transcript(event, None, None)))
print("returned:", asyncio.run(archive_transcript(event, None, None)))
copies = sorted(ARCHIVE.iterdir())
print(len(copies), "archived copies;", all(p.read_text() == fake.read_text() for p in copies))
for p in copies:
    print(" ", p.name)
```

```bash
python archive_demo.py
```

**You should see:** two `returned: {}` lines, then `2 archived copies; True`, then two file names of the form `s-demo-auto-<a long number>.jsonl`. The two numbers differ.

**Why:** the callback copies the full transcript before the SDK summarises it. After compaction, a resumed agent no longer sees the summarised turns, though the file still has them. The timestamp in the name stops the second compaction from overwriting the first copy. The callback returns `{}`, which means "no decision". The registration, `hooks={"PreCompact": [HookMatcher(hooks=[archive_transcript])]}`, is shown in lesson 5.6. The content team has not run that registration against a real compaction, and neither can you cheaply here. Say so if you describe it in an interview. The archive holds file contents and tool output, so keep it private and out of version control.

---

### Step 18 (added 2026-11, deepening) — Per-tenant options (free, offline)

**Do this.** Create `tenant_demo.py`. It builds options only. It starts no process and calls no model.

```python
from claude_agent_sdk import ClaudeAgentOptions


def tenant_options(tenant_id, session_id=None):
    extra = {"resume": session_id} if session_id else {}
    return ClaudeAgentOptions(
        cwd=f"/srv/tenants/{tenant_id}/work",
        setting_sources=[],
        env={"CLAUDE_CODE_DISABLE_AUTO_MEMORY": "1",
             "CLAUDE_CONFIG_DIR": f"/srv/tenants/{tenant_id}/claude"},
        **extra,
    )


for tenant, sid in (("acme", "s-1"), ("zen", None)):
    o = tenant_options(tenant, sid)
    print(tenant, o.cwd, o.setting_sources, o.env["CLAUDE_CONFIG_DIR"], o.resume)
```

```bash
python tenant_demo.py
```

**You should see:**

```text
acme /srv/tenants/acme/work [] /srv/tenants/acme/claude s-1
zen /srv/tenants/zen/work [] /srv/tenants/zen/claude None
```

**Why:** this is the documented isolation recipe from the hosting guide: a `cwd` per tenant, `setting_sources=[]`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, and a per-tenant `CLAUDE_CONFIG_DIR`. Each tenant's transcripts therefore land in a different place. The function trusts `tenant_id` and `session_id`. Resume by ID can find sessions beyond the current project directory, so a session ID that a tenant supplies must be checked against your own tenant-to-session table first, and a tenant ID must not be able to contain `/` or `..`. That check is our advice, and you write it in the extra exercise part.

---

### Step 19 (added 2026-11, deepening) — Why a store must dedupe, and what `mirror_error` hides (free, offline)

Lesson section 6 says a `SessionStore` is a mirror, that a failed `append()` is retried up to 2 more times (3 attempts), that you must dedupe by `entry.uuid`, and that after the third failure the SDK emits `mirror_error`, drops the batch and carries on. This step shows why each rule exists, with a stand-in. **`MiniStore` is not the SDK's interface.** The docs name the methods `append(key, entries)` and `load(key)` and the three key parts `project_key`, `session_id`, `subpath`. The content team did not see the exact Python types of the key and the entries, or whether the real methods are `async`. Check the session-storage page in `resources.md` before you copy a real adapter.

**Do this.** Create `store_demo.py`.

```python
class MiniStore:
    """Stand-in with the two required method names. Not the SDK's own type."""

    def __init__(self):
        self.data = {}

    @staticmethod
    def _k(key):
        return (key["project_key"], key["session_id"], key.get("subpath"))

    def append(self, key, entries):
        rows = self.data.setdefault(self._k(key), [])
        seen = {e["uuid"] for e in rows}
        for entry in entries:
            if entry["uuid"] not in seen:  # dedupe by uuid
                rows.append(entry)
                seen.add(entry["uuid"])

    def load(self, key):
        rows = self.data.get(self._k(key))
        return None if rows is None else list(rows)  # None means "unknown key"


def mirror(store, key, batch, lost_replies):
    """Stand-in for the SDK's forwarding: 1 try plus up to 2 retries.
    A 'lost reply' means the store took the batch but the answer never came back."""
    for attempt in range(1, 4):
        try:
            store.append(key, batch)
            if attempt <= lost_replies:
                raise ConnectionError("reply lost")
            return "ok"
        except ConnectionError:
            pass
    return "mirror_error"


key = {"project_key": "-srv-demo", "session_id": "s-1", "subpath": None}
key2 = {"project_key": "-srv-demo", "session_id": "s-2", "subpath": None}
batch = [{"uuid": "u1", "type": "user"}, {"uuid": "u2", "type": "assistant"}]
store = MiniStore()

print(store.load(key))
print(mirror(store, key, batch, lost_replies=2))
print(len(store.load(key)))
print(mirror(store, key2, batch, lost_replies=3))
print(len(store.load(key2)))
store.append(key, [{"uuid": "u3", "type": "user"}, {"uuid": "u2", "type": "assistant"}])
print([e["uuid"] for e in store.load(key)])
```

```bash
python store_demo.py
```

**You should see:**

```text
None
ok
2
mirror_error
2
['u1', 'u2', 'u3']
```

**Why:** line 1: an unknown key loads as `None`, which is how the SDK knows there is nothing to resume from the store. Lines 2 and 3: two replies were lost, so the batch was sent three times. Without the uuid check the store would hold six entries, not two; this is why the docs say to dedupe by `entry.uuid`. Lines 4 and 5: all three attempts looked like failures, so the stand-in reports `mirror_error` (the SDK would drop the batch and emit a system message with subtype `mirror_error`), yet the store has the data. A `mirror_error` therefore means "I cannot confirm", not "nothing was written". Line 6: a batch with an old uuid in it did not duplicate that entry, and order is kept. Production code must watch for `mirror_error`, because after it the store may be missing entries and a later resume from the store could miss part of the conversation (our reasoning from the drop rule, not a documented sentence). Your real adapter should also pass the SDK's conformance suite (`run_session_store_conformance`, needs `pip install pytest`); that is not run here.

---

## Finish

1. Keep `run.py`, `ask.py` and `notes.md`. Lab 6 needs "resume after restart", and your notes answer questions the docs do not.
2. The session files under `~/.claude/projects/` contain your prompts and the contents of files the agent read. Do not commit them and do not copy them to shared storage.
3. Leave the virtual environment with `deactivate` when you stop for the day.
4. Answer the three "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] A `.jsonl` session file that the SDK wrote without being asked.
- [ ] Two `query()` calls with no shared history, then the same question answered from history with `resume`.
- [ ] The session ID on the init `SystemMessage`, before any result.
- [ ] A run that ended with `error_max_turns`, an ID saved anyway, and the error that `query()` raised afterwards.
- [ ] The same script, restarted, finishing the task without repeating edits.
- [ ] A third start that did nothing and cost nothing.
- [ ] A run killed with Ctrl-C that left `"status": "running"` in `state.json`.
- [ ] Continue picking a different session after an unrelated run.
- [ ] A fork with its own ID, and an original session that did not see the fork's question.
- [ ] Rows 1 to 5 and row 10 of `notes.md` filled in.

Added 2026-11, deepening (Steps 11 to 19):

- [ ] Sessions listed, tagged, renamed and read with no model call, and three documented errors seen.
- [ ] A fork made two ways (helper and `resume_session_at`) from an earlier message.
- [ ] A file edit made by the agent, then rewound from inside the loop, with `restored: True`.
- [ ] An interrupt with a drain, and the same run without the drain.
- [ ] A SIGTERM stop that saved state, and a SIGKILL that did not.
- [ ] A ledger that refused to repeat a `started` side effect.
- [ ] A transcript copied by a `PreCompact`-style callback.
- [ ] Per-tenant options printed.
- [ ] A stand-in store that deduplicated retried batches, and a `mirror_error` that still had the data (Step 19).
- [ ] Rows 6 to 9 and row 11 of `notes.md` filled in.
