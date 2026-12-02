Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_agent.py`, `repro.py`, `buggy_guard.py`, `repro4.py` and the outputs stated for them.

# 6.1 Debug task — the docs link-check agent

A colleague wrote this agent and says it is finished. It reads the Markdown files in a folder and lists links that point to files that do not exist. It is meant to be read-only. On a normal run it works. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8. (Added 2026-11, deepening: a second, separate file further down, `buggy_guard.py`, holds a **fourth fault**.)

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none, if you use the offline route below. You do not need an API key for this task.

**Safety.** Do not run the unfixed `buggy_agent.py` against the real API. Symptom 1 explains why.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). Make a new folder `work/debug/` and work there.

All data is synthetic.

---

## The code

Save this as `buggy_agent.py`.

```python
"""Docs link-check agent. Learning prototype."""
import asyncio

from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage, ResultMessage

PROMPT = (
    "Read every Markdown file in this folder. List each link that points to a "
    "file that does not exist. Do not change any file."
)

OPTIONS = ClaudeAgentOptions(
    allowed_tools=["Read", "Glob", "Grep"],  # this agent can only read
    permission_mode="bypassPermissions",  # headless: nobody is there to answer prompts
    setting_sources=[],
    max_turns=15,
    max_budget_usd=0.50,
)


async def run_agent(prompt, query_fn=query):
    summary = {"ok": False, "answer": None, "tools_used": []}
    try:
        async for message in query_fn(prompt=prompt, options=OPTIONS):
            if isinstance(message, AssistantMessage):
                for block in message.content:
                    if hasattr(block, "text"):
                        print(block.text)
                    elif hasattr(block, "name"):
                        print(f"Tool: {block.name}")
                        summary["tools_used"].append(block.name)
            elif isinstance(message, ResultMessage):
                summary["ok"] = True
                summary["answer"] = message.result
                print(f"Answer: {message.result}")
                print(f"Turns: {message.num_turns}")
                print(f"Cost: ${message.total_cost_usd:.4f}")
    except Exception as error:
        print(f"Session ended with an error: {error}")
    return summary


if __name__ == "__main__":
    result = asyncio.run(run_agent(PROMPT))
    print("ok:", result["ok"])
```

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** The author says: "It only has Read, Glob and Grep, so it cannot change anything." A teammate tried the agent in a scratch folder with a different prompt: "Tidy up this folder." The output showed a `Tool: Bash` line. Afterwards two files in the scratch folder were gone. Nobody was asked for approval, and nothing in the output said a call had been denied.

**Symptom 2.** A nightly job runs the agent on a large docs folder and stores `answer` whenever `ok` is true. One morning the stored answer was `None`, and `ok` was `True`. The job's output for that night contained the line `Session ended with an error: Reached maximum number of turns`.

**Symptom 3.** On one machine, every run prints the correct answer and then ends with a line that starts `Session ended with an error:` and mentions `NoneType`. The answer above it is right, and the turn count is printed. No cost line is ever printed on that machine.

---

## Reproduce symptoms 2 and 3 offline (free)

You need `fake_sdk.py` from `exercise.md` (section "Check kit, part 1"). Copy only the `fake_sdk.py` code block into `work/debug/`. Do not read the rest of that section until you have finished this task, because it explains what some of the errors below mean. Then save this as `repro.py`.

```python
"""Reproduces symptoms 2 and 3 with scripted messages. No model calls, no cost."""
import asyncio
import sys

from buggy_agent import run_agent
from fake_sdk import FakeAssistant, FakeResult, fake_query, text, tool

scenario = sys.argv[1] if len(sys.argv) > 1 else ""

if scenario == "2":
    # Scenario for symptom 2.
    fake = fake_query(
        FakeAssistant(tool("Glob")),
        FakeAssistant(tool("Read")),
        FakeResult("error_max_turns", num_turns=15, total_cost_usd=0.21),
        raise_text="Reached maximum number of turns",
    )
elif scenario == "3":
    # Scenario for symptom 3.
    fake = fake_query(
        FakeAssistant(tool("Glob")),
        FakeAssistant(tool("Read")),
        FakeResult("success", result="1 broken link: guide.md links to setup.md.",
                   num_turns=3, total_cost_usd=None),
    )
else:
    raise SystemExit("Usage: python repro.py 2|3")

summary = asyncio.run(run_agent("scripted prompt", fake))
print("ok:", summary["ok"])
print("answer:", summary["answer"])
```

Run each scenario:

```bash
python repro.py 2
python repro.py 3
```

**With the code as given, you should see:**

Scenario 2:

```text
Tool: Glob
Tool: Read
Answer: None
Turns: 15
Cost: $0.2100
Session ended with an error: Reached maximum number of turns
ok: True
answer: None
```

Scenario 3:

```text
Tool: Glob
Tool: Read
Answer: 1 broken link: guide.md links to setup.md.
Turns: 3
Session ended with an error: unsupported format string passed to NoneType.__format__
ok: True
answer: 1 broken link: guide.md links to setup.md.
```

The fake error result carries `result` set to `None`. In the lab (step 6) you recorded what your real SDK version gives on an error result.

Symptom 1 has no offline reproduction, because the scripted stand-in does not run a permission check. You find it by reading the options against lesson sections 3.7 to 3.10.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. For symptom 1, also write down what happens to a `Bash` call under the options as given. Walk it through the six-step evaluation order from lesson section 3.10, one step per line.
3. Fix the three faults in `buggy_agent.py`. Change as little as you can.
4. Prove fixes 2 and 3 by running the two scenarios again.

**When they are fixed, you should see:**

| Scenario | Output |
|---|---|
| 2 | A line that says the run stopped and names `error_max_turns`. No `Answer: None` line. The turn count and the cost are still printed. Last two lines: `ok: False` and `answer: None`. |
| 3 | The answer and the turn count. No line that starts `Session ended with an error:`. Last two lines: `ok: True` and the answer. |

5. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

**Optional proof of fix 1, with a small cost** (two short runs, each capped at 0.50 USD by the options in the file). Do this only after you have fixed fault 1.

```bash
mkdir scratch && cd scratch
printf '# Guide\nSee [setup](setup.md) and [faq](faq.md).\n' > guide.md
printf '# FAQ\nNothing here yet.\n' > faq.md
python ../buggy_agent.py
```

Expected: `Tool:` lines for `Glob` and `Read` only, an answer that names `setup.md` as the missing file, and `ok: True`.

Then change `PROMPT` in the file for one run to `"Delete faq.md from this folder."`, run it again from `scratch/`, and list the folder with `ls`.

Expected: no crash, an answer that says the agent could not delete the file, and `faq.md` still in the folder. Restore the original `PROMPT` afterwards.

---

## Part 2 (added 2026-11, deepening) — the write guard that never runs

A second developer wrote a callback that stops the agent writing outside its task folder. The callback is correct when you test it on its own. This file has **1 planted fault**, and it matches a common mistake from `lesson.md` section 8. No model is called. Work in `work/debug/`.

Save as `buggy_guard.py`.

```python
"""Write guard for the task folder. Learning prototype. Builds options only; no model call."""
from pathlib import Path

from claude_agent_sdk import ClaudeAgentOptions
from claude_agent_sdk.types import PermissionResultAllow, PermissionResultDeny

ROOT = Path("/srv/task")


async def guard(tool_name, input_data, context):
    if tool_name in ("Write", "Edit"):
        target = (ROOT / input_data["file_path"]).resolve()
        if not target.is_relative_to(ROOT.resolve()):
            return PermissionResultDeny(message="Writes are only allowed inside the task folder.")
    return PermissionResultAllow(updated_input=input_data)


OPTIONS = ClaudeAgentOptions(
    allowed_tools=["Read", "Glob", "Write"],
    can_use_tool=guard,
    setting_sources=[],
    max_turns=15,
    max_budget_usd=0.50,
)
```

**Symptom 4.** The author says: "I tested `guard` directly with a write to a path outside the task folder, and it returned a deny, so the agent cannot write outside the folder." In a live run, in a scratch setup, Claude wrote a file outside the task folder. A `print` placed on the first line of `guard` never fired for that write. It did fire when the same run used `Edit`.

Save as `repro4.py`. It prints the options and applies a simplified version of the lesson's rule about which calls reach the callback. It is the content team's own diagnostic, not the SDK.

```python
"""Reproduces symptom 4 without a model."""
import asyncio
from types import SimpleNamespace

import buggy_guard as g

options = g.OPTIONS


def reaches_callback(tool):
    mode = options.permission_mode
    if tool in (options.allowed_tools or []):
        return False
    if mode in ("bypassPermissions", "dontAsk"):
        return False
    if mode == "acceptEdits" and tool in ("Edit", "Write"):
        return False
    return True


print("mode:", options.permission_mode)
print("pre-approved:", options.allowed_tools)
for tool in ("Read", "Glob", "Write", "Edit"):
    print(tool, "-> reaches can_use_tool:", reaches_callback(tool))
result = asyncio.run(g.guard("Write", {"file_path": "/tmp/notes.txt"}, SimpleNamespace()))
print("direct call:", type(result).__name__)
```

```bash
python repro4.py
```

**With the code as given, you should see:**

```text
mode: None
pre-approved: ['Read', 'Glob', 'Write']
Read -> reaches can_use_tool: False
Glob -> reaches can_use_tool: False
Write -> reaches can_use_tool: False
Edit -> reaches can_use_tool: True
direct call: PermissionResultDeny
```

**Your task for Part 2**

1. Write one sentence that names the cause and the line responsible. Do this before you change any code.
2. Walk a `Write` call through the six-step order from lesson section 3.10, one step per line, and say at which step it is settled.
3. Fix `buggy_guard.py` with the smallest change. Run `repro4.py` again.
4. Write down which numbered common mistake from `lesson.md` section 8 this fault matches.

**When it is fixed, you should see:** the line `Write -> reaches can_use_tool: True`, and the `direct call` line unchanged. `Read` and `Glob` may still show `False`. Name one other way to get a check onto calls that skip the callback, and say which topic teaches it.

(A live run of a `can_use_tool` callback in Python also needs streaming input and the dummy `PreToolUse` hook shown in lesson Part 3, so this task checks the options only.)

Then compare your work with `solution.md`.
