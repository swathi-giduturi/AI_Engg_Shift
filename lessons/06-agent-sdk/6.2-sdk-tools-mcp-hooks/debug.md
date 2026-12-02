Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `leave_agent.py`, `repro.py`, `leave_extras.py`, `repro_extra.py` and the outputs stated for them.

# 6.2 Debug task — the leave-desk agent

A colleague wrote this agent and says it is finished. It starts without errors and answers general questions. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8. A fix may touch more than one line. A fourth fault, in a separate file, is added in the last section (added 2026-11, deepening).

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none, if you use the offline route below. You do not need a model call or an API key for this task.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). `leave_agent.py` imports `claude_agent_sdk` at the top, so the package must be installed even on the offline route.

All data is synthetic.

---

## What the agent is meant to do

- It has two custom tools in one in-process server: `get_balance` (how many days of leave an employee has left) and `book_leave` (book some days; half days are allowed).
- Every MCP tool call is logged to `leave_calls.jsonl`.
- Policy: a booking of more than 10 days needs a manager, so the agent must never make one. A hook enforces this.

---

## The code

Save this as `leave_agent.py`.

```python
"""Leave-desk agent. Learning prototype. All data is synthetic."""
import asyncio
import json
import sys
import time
from typing import Annotated, Any

from claude_agent_sdk import (
    ClaudeAgentOptions, ClaudeSDKClient, HookMatcher, ResultMessage, SystemMessage,
    create_sdk_mcp_server, tool,
)

LOG_PATH = "leave_calls.jsonl"
MAX_DAYS_WITHOUT_APPROVAL = 10
SERVER_KEY = "hr.leave"
ALLOWED_TOOLS = ["mcp__hr.leave__get_balance", "mcp__hr.leave__book_leave"]

BALANCES = {"E-101": 14.0, "E-102": 3.5, "E-103": 25.0}  # days of leave left


def _text(message, is_error=False):
    result = {"content": [{"type": "text", "text": message}]}
    if is_error:
        result["is_error"] = True
    return result


async def get_balance_impl(args: dict[str, Any]) -> dict[str, Any]:
    employee_id = args["employee_id"]
    days_left = BALANCES[employee_id]
    return _text(f"{employee_id} has {days_left} days of leave left.")


async def book_leave_impl(args: dict[str, Any]) -> dict[str, Any]:
    employee_id = args.get("employee_id")
    days = args.get("days")
    if employee_id not in BALANCES:
        return _text(f"No employee with ID {employee_id!r}. IDs look like E-101. "
                     "Ask the user to check the ID. Do not guess another one.", is_error=True)
    if isinstance(days, bool) or not isinstance(days, (int, float)) or days <= 0:
        return _text(f"days must be a number above 0, got {days!r}. "
                     "Call the tool again with a valid number.", is_error=True)
    if days > BALANCES[employee_id]:
        return _text(f"{employee_id} has only {BALANCES[employee_id]} days left. "
                     "Do not retry. Tell the user.", is_error=True)
    BALANCES[employee_id] -= days
    return _text(f"Booked {days} days for {employee_id}. "
                 f"{BALANCES[employee_id]} days left.")


@tool(
    "get_balance",
    "Get how many days of leave one employee has left. Use this before booking leave.",
    {"employee_id": Annotated[str, "Employee ID, for example E-101"]},
)
async def get_balance(args: dict[str, Any]) -> dict[str, Any]:
    return await get_balance_impl(args)


@tool(
    "book_leave",
    "Book leave for one employee and return the new balance. "
    "Use this only when the user clearly asks to book leave.",
    {
        "employee_id": Annotated[str, "Employee ID, for example E-101"],
        "days": Annotated[float, "Number of days to book. Half days are allowed, for example 2.5"],
    },
)
async def book_leave(args: dict[str, Any]) -> dict[str, Any]:
    return await book_leave_impl(args)


leave_server = create_sdk_mcp_server(
    name="leave",
    version="1.0.0",
    tools=[get_balance, book_leave],
)


async def log_call(input_data, tool_use_id, context):
    record = {"time": time.time(), "event": input_data["hook_event_name"],
              "tool": input_data.get("tool_name"), "tool_use_id": tool_use_id}
    with open(LOG_PATH, "a") as f:
        f.write(json.dumps(record) + "\n")
    return {}


async def guard_long_leave(input_data, tool_use_id, context):
    if not input_data.get("tool_name", "").endswith("__book_leave"):
        return {}
    days = input_data["tool_input"].get("days")
    if isinstance(days, int):
        if days > MAX_DAYS_WITHOUT_APPROVAL:
            return {"hookSpecificOutput": {
                "hookEventName": input_data["hook_event_name"],
                "permissionDecision": "deny",
                "permissionDecisionReason": (
                    f"Bookings over {MAX_DAYS_WITHOUT_APPROVAL} days need a manager. "
                    "Do not retry. Tell the user to ask their manager.")}}
        return {}


def build_options():
    return ClaudeAgentOptions(
        setting_sources=[],
        tools=[],
        mcp_servers={SERVER_KEY: leave_server},
        allowed_tools=ALLOWED_TOOLS,
        hooks={
            "PreToolUse": [
                HookMatcher(matcher="^mcp__", hooks=[log_call]),
                HookMatcher(matcher="^mcp__", hooks=[guard_long_leave]),
            ],
            "PostToolUse": [HookMatcher(matcher="^mcp__", hooks=[log_call])],
        },
    )


async def main(task):
    async with ClaudeSDKClient(options=build_options()) as client:
        await client.query(task)
        async for message in client.receive_response():
            if isinstance(message, SystemMessage):
                if message.subtype == "init":
                    print("servers:", message.data.get("mcp_servers", []))
                    print("tools:", message.data.get("tools", []))
                else:
                    print("system:", message.subtype, message.data.get("tag"))
            if isinstance(message, ResultMessage):
                if message.subtype == "success":
                    print(message.result)
                else:
                    print("[run ended]", message.subtype)
    print("balances:", BALANCES)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
```

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "I asked: how many days of leave does E-101 have left? The agent told me it has a leave tool but is not able to use it. No error was printed. The first lines of the run looked healthy: the server entry did not say `failed`, and the tools line was `tools: ['mcp__hr_leave__get_balance', 'mcp__hr_leave__book_leave']`."

**Symptom 2.** A tester called the hook function directly, the way the lesson advises. "With a booking of 12 days the hook answers deny, which is correct. With a booking of 12.5 days the hook gives back nothing at all. We expect that in a real run the 12.5-day booking would go through, and the console would show a `system:` line that ends in `hook_callback_failed`."

**Symptom 3.** The same tester called the tool logic directly. "Asking for the balance of E-999, which does not exist, ends in a Python traceback. In a real run we expect the agent to quote a bare `'E-999'` back at the user as the error, and perhaps to retry the same call."

Symptoms 2 and 3 come from direct calls because, with symptom 1 present, no tool call is approved in a real run.

---

## Reproduce the symptoms offline (free)

Save this as `repro.py` in the same folder.

```python
"""Reproduces the three symptoms. No model calls, no cost."""
import asyncio
import sys

import leave_agent as agent

# The tool names from the bug report. Built by the content team from the naming rule in
# lesson section 3.4 for the key "hr.leave". Not captured from a real run.
REPORTED_TOOLS = ["mcp__hr_leave__get_balance", "mcp__hr_leave__book_leave"]


def pre_approved(name, allowed):
    for entry in allowed:
        if entry == name:
            return True
        if entry.endswith("*") and name.startswith(entry[:-1]):
            return True
    return False


def fake_booking(days):
    return {"hook_event_name": "PreToolUse", "session_id": "s-1", "cwd": "/tmp",
            "tool_name": REPORTED_TOOLS[1],
            "tool_input": {"employee_id": "E-103", "days": days}}


scenario = sys.argv[1]

if scenario == "1":
    for name in REPORTED_TOOLS:
        print(name, "-> pre-approved:", pre_approved(name, agent.ALLOWED_TOOLS))
elif scenario == "2":
    for days in (12, 12.5, 3, 2.5, None):
        out = asyncio.run(agent.guard_long_leave(fake_booking(days), "toolu_test", None))
        print(f"days={days!r:5} -> hook returned {out!r}")
elif scenario == "3":
    out = asyncio.run(agent.get_balance_impl({"employee_id": "E-999"}))
    print("returned:", out)
    out = asyncio.run(agent.get_balance_impl({}))
    print("returned:", out)
else:
    raise SystemExit("Usage: python repro.py 1|2|3")
```

Run each scenario:

```bash
python repro.py 1
python repro.py 2
python repro.py 3
```

**With the code as given:**

| Scenario | What you see |
|---|---|
| 1 | Both lines end in `pre-approved: False` |
| 2 | `days=12` returns a dictionary with `'permissionDecision': 'deny'`. `days=3` returns `{}`. `days=12.5`, `days=2.5` and `days=None` each return `None` |
| 3 | A traceback whose last line is `KeyError: 'E-999'` |

Scenario 1 keeps the server key at a value that gives the reported tool names. If your fix changes the key so that the names change, work out the new names with the rule from the lesson and update `REPORTED_TOOLS` to match.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `leave_agent.py`. Change as little as you can. Do not rewrite `book_leave_impl` or `log_call`.
3. Prove each fix by running the three scenarios again.

**When all three are fixed, you should see:**

| Scenario | Output |
|---|---|
| 1 | Both lines end in `pre-approved: True` |
| 2 | Every line shows a dictionary. `12` and `12.5` are denied. `3` and `2.5` return `{}`. `None` is denied. No line shows `None` as the returned value |
| 3 | Two `returned:` lines, no traceback. Each shows a result with a `content` list, `'is_error': True`, and a message that says what was wrong and what to do next |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. For one of the three faults, fixing the function is not enough on its own. Ask of each fix: "if this code had a new bug tomorrow, what would happen to the user?" Where the answer is not acceptable, add the protection the lesson names.

**Optional, with a very small cost:** after fixing, run the real thing twice and read the `balances:` line each time.

```bash
python leave_agent.py "How many days of leave does E-101 have left?"
python leave_agent.py "Book 12.5 days of leave for E-103."
```

Expected: the first answer says 14 days. After the second, E-103 still has 25.0 days.

Then compare your work with `solution.md`. Do the fourth fault below first if you want to see all four answers together.

---

## Part 2 — a fourth fault in the rounding hook (added 2026-11, deepening)

The colleague added a second file. Policy: leave is booked in half days, so a hook rounds `days` to the nearest half day before `book_leave` runs. Save this as `leave_extras.py` next to `leave_agent.py`. It is registered the way the last line shows. (Registration needs the key from `leave_agent.py`; assume faults 1 to 3 are fixed.)

```python
"""Half-day rounding hook for the leave agent. Learning prototype."""
from claude_agent_sdk import HookMatcher


async def round_days(input_data, tool_use_id, context):
    if input_data.get("hook_event_name") != "PreToolUse":
        return {}
    tool_input = input_data.get("tool_input", {})
    days = tool_input.get("days")
    if isinstance(days, bool) or not isinstance(days, (int, float)):
        return {}
    return {"hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "updatedInput": {"days": round(days * 2) / 2}}}


ROUNDING_HOOKS = {
    "PreToolUse": [HookMatcher(matcher="mcp__hr_leave__book_leave", hooks=[round_days])],
}
```

**Symptom 4.** "After we turned the rounding hook on, every real `book_leave` call comes back as a tool error. The text in the tool result says `returned updatedInput that failed schema validation`. Nothing is booked, and the agent apologises and tries again. When the tester called `round_days` directly, the number was rounded correctly (2.3 became 2.5). The tester also noticed that the new input printed by the script below has fewer entries than the original input."

Reproduce it offline (free). Save as `repro_extra.py`:

```python
import asyncio

import leave_extras as x

tool_input = {"employee_id": "E-103", "days": 2.3}
pre = {"hook_event_name": "PreToolUse", "tool_name": "mcp__hr_leave__book_leave",
       "tool_input": tool_input}
out = asyncio.run(x.round_days(pre, "toolu_test", None))
new = out.get("hookSpecificOutput", {}).get("updatedInput")
print("updatedInput:", new)
print("keys kept:", sorted(new) if new else None)
print("original:", tool_input)
```

**With the code as given:**

```text
updatedInput: {'days': 2.5}
keys kept: ['days']
original: {'employee_id': 'E-103', 'days': 2.3}
```

**Your task:** name the cause and the common mistake from `lesson.md` section 8 that it matches, fix `round_days`, and prove the fix by running `repro_extra.py` again. Expected after the fix: `updatedInput` shows both keys, `days` is 2.5, and `original` is unchanged. Also say what the result would be if the hook returned `permissionDecision: "allow"` next to the fixed `updatedInput`, and whether you would add it.
