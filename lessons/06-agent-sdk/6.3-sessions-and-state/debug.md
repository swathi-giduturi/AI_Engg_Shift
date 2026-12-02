Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_helpdesk.py`, `repro.py` and the outputs stated for them.

# 6.3 Debug task — the code helpdesk

A colleague wrote a small helpdesk. Each user asks questions about the code in a shared project folder, and comes back later with follow-up questions. The helpdesk keeps one conversation per user. Your colleague tested it alone, with short questions, and says it is finished. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8. Part 2 at the end of this file (added 2026-11, deepening) adds a fourth fault, in the helpdesk's stop button.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none, if you use the offline route below. You do not need the real SDK calls or an API key for this task.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). `buggy_helpdesk.py` imports `claude_agent_sdk` at the top, so the package must be installed even on the offline route.

All data is synthetic.

---

## The code

Save this as `buggy_helpdesk.py`.

```python
"""Per-user code helpdesk. Learning prototype."""
import asyncio
import json
import pathlib
import sys

from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage

MODEL = "claude-sonnet-5-5"
STATE = pathlib.Path("helpdesk_state.json")  # maps a user name to that user's session ID


def load_sessions():
    return json.loads(STATE.read_text()) if STATE.exists() else {}


def save_sessions(sessions):
    STATE.write_text(json.dumps(sessions, indent=2))


async def ask(user, question):
    sessions = load_sessions()
    extra = {"continue_conversation": True} if user in sessions else {}
    options = ClaudeAgentOptions(
        model=MODEL,
        allowed_tools=["Read", "Glob", "Grep"],
        max_turns=6,
        max_budget_usd=0.30,
        **extra,
    )
    session_id = None
    async for message in query(prompt=question, options=options):
        if isinstance(message, ResultMessage):
            session_id = message.session_id
            print("Answer:", message.result)
    sessions[user] = session_id
    save_sessions(sessions)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit('Usage: python buggy_helpdesk.py <user> "<question>"')
    asyncio.run(ask(sys.argv[1], sys.argv[2]))
```

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** Bob: "This morning I asked about the payment module and got a good answer. This afternoon I asked 'And what about the second file?' The answer talked about the login module. I never asked about login. Alice did, an hour before me."

**Symptom 2.** Alice: "I asked it to explain every module in the project. After a while the screen showed `Answer: None`. It was printed exactly like an answer."

**Symptom 3.** Alice, same question: "Straight after that line the program died with a Python traceback. The last line of the traceback began `Claude Code returned an error result:`. When I asked 'Carry on from where you stopped', it had no idea what I meant. It behaved like a first conversation."

---

## Reproduce the symptoms offline (free)

You need `fake_sdk.py` from `exercise.md` (section "Check kit, part 1"). Copy only that code block into the same folder as `buggy_helpdesk.py`. Then save this as `repro.py`.

```python
"""Reproduces the symptoms with scripted SDK messages. No API calls, no cost."""
import asyncio
import json
import os
import sys
import tempfile

import buggy_helpdesk as app
from fake_sdk import FakeResult, FakeSDK, init, install, result

os.chdir(tempfile.mkdtemp())  # the state file is created here, not in your folder
scenario = sys.argv[1]


def show(fake):
    for number, c in enumerate(fake.calls, start=1):
        print(f"query() call {number}: resume={c.resume!r} "
              f"continue_conversation={c.continue_conversation!r} max_turns={c.max_turns}")
    state = json.loads(app.STATE.read_text()) if app.STATE.exists() else "(no file)"
    print("state file:", state)
    print("result read on a non-success message:", FakeResult.bad_result_reads, "time(s)")


if scenario == "1":
    # Bob and Alice both have a saved conversation. Bob asks a follow-up.
    app.STATE.write_text(json.dumps({"bob": "s-bob", "alice": "s-alice"}))
    fake = FakeSDK([init("s-bob"), result("success", "s-bob", cost=0.01, text="Bob's answer.")])
    install(app, fake)
    asyncio.run(app.ask("bob", "And what about the second file?"))
    show(fake)
elif scenario == "2":
    # Alice's first question hits the turn limit. Then she asks a follow-up.
    fake = FakeSDK(
        [init("s-alice"), result("error_max_turns", "s-alice", cost=0.02),
         Exception("Claude Code returned an error result: <turn-limit report>")],
        [init("s-alice"), result("success", "s-alice", cost=0.01, text="Alice's answer.")],
    )
    install(app, fake)
    try:
        asyncio.run(app.ask("alice", "Explain every module in this project."))
    finally:
        print("--- after the first question ---")
        show(fake)
    asyncio.run(app.ask("alice", "Carry on from where you stopped."))
    print("--- after the follow-up ---")
    show(fake)
else:
    raise SystemExit("Usage: python repro.py 1|2")
```

Run each scenario:

```bash
python repro.py 1
python repro.py 2
```

The fake cannot choose a session. It only shows which options your code sent to `query()`. Use what you know from the lesson to say what the real SDK would do with those options.

**With the code as given**, you should see:

| Scenario | Output |
|---|---|
| 1 | `Answer: Bob's answer.` then `query() call 1: resume=None continue_conversation=True max_turns=6`. No traceback. The fault is in that line of output. |
| 2 | `Answer: None`, then `--- after the first question ---`, then `state file: (no file)` and `result read on a non-success message: 1 time(s)`, then a traceback whose last line is `Exception: Claude Code returned an error result: <turn-limit report>`. The follow-up never runs. |

Scenario 2 shows symptoms 2 and 3 together. The text after the colon in the scripted exception is illustrative: a real SDK prints the CLI's own report there, and the exact turn-limit wording was not confirmed. Only the prefix `Claude Code returned an error result:` is documented (troubleshooting page).

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `buggy_helpdesk.py`. Change as little as you can.
3. Prove each fix by running both scenarios again.

**When all three are fixed, you should see:**

| Scenario | Output |
|---|---|
| 1 | `Answer: Bob's answer.` and `query() call 1: resume='s-bob' continue_conversation=False max_turns=6`. Alice's entry is still in the state file. |
| 2 | No traceback and no `Answer: None`. A line of your own that says the run stopped and why. After the first question: the state file holds `'alice': 's-alice'`, and `result read on a non-success message: 0 time(s)`. After the follow-up: `Answer: Alice's answer.` and `query() call 2: resume='s-alice' ...`. |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

**Optional, with a very small cost:** after fixing, try the real thing in your lab `work/` folder. Each call is capped at $0.30.

```bash
python buggy_helpdesk.py alice "Which function in utils.py is the longest?"
python buggy_helpdesk.py bob "How many functions does utils.py have?"
python buggy_helpdesk.py alice "Before this message, what did I ask you?"
```

The third answer should be about the longest function, not about counting functions.

Then compare your work with `solution.md`.

---

## Part 2 — the stop button (added 2026-11, deepening)

The helpdesk now has a Stop button. A user can interrupt a long answer and type something new in the same conversation. Your colleague wrote it as a small module and says it works. It has **1 planted fault**, which matches a common mistake from `lesson.md` section 8. Symptoms only here; the answer is in `solution.md`.

**Time:** about 20 minutes. **Cost:** none. No API key, no model call.

Save this as `buggy_stop.py`.

```python
"""Stop button for the helpdesk. Learning prototype."""
from claude_agent_sdk import ResultMessage


async def read_answer(client):
    """Read one turn. receive_response() ends after a ResultMessage."""
    answer = None
    async for message in client.receive_response():
        if isinstance(message, ResultMessage):
            answer = message.result if message.subtype == "success" else None
    return answer  # the loop ran to the end; no early exit


async def ask(client, question):
    await client.query(question)
    return await read_answer(client)


async def stop_and_ask(client, question):
    """The user pressed Stop and typed a new question."""
    await client.interrupt()
    return await ask(client, question)
```

**The symptom.** Carol: "I pressed Stop on a long answer and typed 'Just say hello'. The screen showed `Answer: None`. So I asked 'What is 2+2?' and the helpdesk replied 'reply to: Just say hello'. Every answer after that is one question behind."

### Reproduce it offline (free)

You need `fake_sdk.py` from `exercise.md` (section "Check kit, part 1"). Save this as `repro_stop.py`.

```python
"""Reproduces the Stop button symptom with a scripted client. No API calls, no cost."""
import asyncio

import buggy_stop as app
from fake_sdk import FakeResult, result

app.ResultMessage = FakeResult


class FakeClient:
    """Mimics two documented facts: interrupt() does not clear the message buffer,
    and receive_response() ends after a result message."""

    def __init__(self):
        self.buffer = []

    async def interrupt(self):
        # the interrupted turn's own result message stays in the stream
        # subtype is illustrative; the docs give only terminal_reason for interrupted turns (lab notes row 6)
        self.buffer.append(result("error_during_execution", "s-1"))

    async def query(self, prompt):
        self.buffer.append(result("success", "s-1", text=f"reply to: {prompt}"))

    async def receive_response(self):
        while self.buffer:
            message = self.buffer.pop(0)
            yield message
            if isinstance(message, FakeResult):
                return


async def main():
    client = FakeClient()
    print("stop_and_ask:", await app.stop_and_ask(client, "Just say hello"))
    print("ask:", await app.ask(client, "What is 2+2?"))


asyncio.run(main())
```

```bash
python repro_stop.py
```

**With the code as given**, you should see:

```text
stop_and_ask: None
ask: reply to: Just say hello
```

**Your task.** Write one sentence naming the cause and the lines responsible, before you change any code. Fix `buggy_stop.py` with the smallest change. Run `repro_stop.py` again. When it is fixed you should see:

```text
stop_and_ask: reply to: Just say hello
ask: reply to: What is 2+2?
```

Then write down which numbered common mistake from `lesson.md` section 8 it matches, and compare with `solution.md`, section B.7.
