Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check scripts below (`check_offline.py`, and `check_part_b.py` in Part B) and the outputs stated for them.

# 6.2 Solo exercise — an IT asset desk agent

Build this from a blank file. Do not copy a lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 2 hours.

**Cost.** Checks 1 to 3 call your functions directly and cost nothing. Check 4 makes three real agent runs, each a few turns with a one-line prompt. That is a very small cost, but the content team did not check current prices, so look at the pricing page in the official docs and watch your Console usage page.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder), or make a new one with the same two packages. Work in a folder that holds only this exercise. The offline checks need the `claude-agent-sdk` package installed, because your file imports it. They do not need an API key.

---

## Goal

An IT team keeps a register of devices. You will write an SDK agent that can list devices and retire a device. Two rules come from the team:

1. Every tool call is written to an audit log.
2. The agent must never retire a server. Server asset tags start with `SRV-`. This rule is enforced by a hook, before the tool runs.

All data is synthetic and lives in memory. No real system is touched.

---

## Starter data

This is data, not logic. Copy it to the top of a new file named `fleet_agent.py`.

```python
DEVICES = {  # synthetic data
    "LAP-0042": {"model": "Laptop 14", "status": "in_storage"},
    "LAP-0077": {"model": "Laptop 16", "status": "in_use"},
    "MON-0310": {"model": "Monitor 27", "status": "in_storage"},
    "SRV-0001": {"model": "Rack server", "status": "in_use"},
    "PHN-0150": {"model": "Desk phone", "status": "retired"},
}

STATUSES = ["in_use", "in_storage", "retired"]
```

---

## Requirements

### R1. Module layout

`fleet_agent.py` must expose these names, because the check script imports them.

| Name | What it is |
|---|---|
| `DEVICES`, `STATUSES` | The starter data. Change `DEVICES` in place. Never reassign it. |
| `SERVER_KEY` | The string `"fleet"`. Use it as the key in `mcp_servers`. |
| `ALLOWED_TOOLS` | A list with the full names of your two tools, written out one by one. No wildcard. |
| `LOG_PATH` | The audit log file name, `"fleet_calls.jsonl"`. Your hooks must read this name each time they write, because the check script changes it to a temporary file. |
| `find_devices_impl(args)` | Async function with the logic of the first tool. |
| `retire_device_impl(args)` | Async function with the logic of the second tool. |
| `audit_log(input_data, tool_use_id, context)` | The logging hook. |
| `guard_retire(input_data, tool_use_id, context)` | The blocking hook. |

Each `@tool` handler is one line that calls its `_impl` function. This keeps the logic in plain functions that you can test without a model.

The agent must start only when the file is run as a script (`if __name__ == "__main__":`). Importing the file must not start a run. As a script, it takes the task from the first command-line argument.

### R2. Two custom tools in one in-process server

| Tool name | Inputs | Result on success |
|---|---|---|
| `find_devices` | `status` — **optional** string, one of `STATUSES` | One line per matching device: tag, model, status. With no `status`, all devices. If nothing matches, a normal result that says so. |
| `retire_device` | `asset_tag` — string, required. `reason` — string, required, 1 to 200 characters | Sets the device's status to `"retired"` and confirms it in one sentence. |

- `status` must really be optional. Choose the schema form that allows this.
- Give each input a description that Claude can read.
- Each description says what the tool does and when to use it.
- Every result has the shape the SDK requires. Use `text` blocks.
- Wrap both tools in one server made with `create_sdk_mcp_server`.

### R3. Handlers that fail in a way the model can use

The inputs were written by the model. Check them before you act.

- `find_devices`: a `status` that is not in `STATUSES` is an error.
- `retire_device`: an unknown `asset_tag`, a missing input, a `reason` that is empty or over 200 characters, and a device that is already retired are each an error.
- An error is returned, not raised: the right result shape, with `"is_error": True`, and a message that says what went wrong and what to try next.
- No exception leaves either function for any of these inputs.
- A failed `retire_device` call changes nothing in `DEVICES`.
- `retire_device_impl` does **not** check the `SRV-` rule. In this exercise that rule lives in the hook, so that check 4 proves the hook works. Write one sentence in your notes on whether you would keep it that way in production.

### R4. The audit hook

- Registered for `PreToolUse`, `PostToolUse` and `PostToolUseFailure`, for every MCP tool.
- Appends one JSON line per event to `LOG_PATH` with these keys: `time`, `event`, `tool`, `tool_use_id`.
- Never writes `tool_input`, or any value from it, to the log.
- Works when `input_data` has no `tool_name` key.
- Returns `{}` on every path.

### R5. The guard hook

- Registered for `PreToolUse`, for the `retire_device` tool only, and set to fail closed.
- Reads `asset_tag` from `tool_input`.
- Returns the deny shape, with a reason the model can act on, when the tag starts with `SRV-`.
- Also denies when `asset_tag` is missing or is not a string.
- Returns `{}` otherwise.
- Every path returns a dictionary.
- When it denies, it also appends one line to `LOG_PATH` with the keys from R4 plus `"decision": "deny"`.

### R6. The agent options and the run

- Your in-process server is registered under `SERVER_KEY`.
- `allowed_tools` is `ALLOWED_TOOLS`.
- Claude has no built-in tools. It can use only your two tools.
- Settings files are not loaded, so your 4.4 hooks do not fire.
- The run has a turn cap (6.1).
- Use `ClaudeSDKClient`, as the lesson's hook example does.
- The message loop does four things:
  1. On the `init` message, prints each MCP server entry, and stops the run if a status is `failed` or `needs-auth`. The hooks page ("Session hooks not available in Python") advises using the first message from `client.receive_response()` as a trigger, which implies it is available. Confirm that it is the `init` message. If you never see it, write that down as a gap and check the docs.
  2. Prints a warning when a message carries the tag `hook_callback_failed`.
  3. On the result message, checks the subtype before reading the result.
  4. After the run, prints the tag and status of every device.

---

## Constraints

- Only the Python standard library and the `claude-agent-sdk` package.
- The API key comes from the `ANTHROPIC_API_KEY` environment variable. It never appears in a file, a print, a log line or an error message.
- No permission mode that approves everything. Approval comes from `allowed_tools`.
- No real asset system, and no network calls other than the agent run itself.
- No model ID in the code. Use the SDK default, as the lesson does.

---

## How to check it works

### Checks 1 to 3 — `check_offline.py` (free)

This is test scaffolding, not part of your answer. Copy it into the same folder as `fleet_agent.py`.

```python
"""Offline checks for fleet_agent.py. No model calls, no cost."""
import asyncio
import json
import os
import tempfile

import fleet_agent as agent

agent.LOG_PATH = os.path.join(tempfile.mkdtemp(), "check_calls.jsonl")
CANARY = "CANARY-9f3"


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def safe(func, *args):
    """Run an async function. Return its result, or the exception it raised."""
    try:
        return asyncio.run(func(*args))
    except Exception as exc:
        return exc


def is_result(value):
    return (isinstance(value, dict)
            and isinstance(value.get("content"), list)
            and len(value["content"]) > 0
            and all(isinstance(b, dict) and b.get("type") == "text"
                    and isinstance(b.get("text"), str) for b in value["content"]))


def is_error(value):
    return is_result(value) and value.get("is_error") is True


def text_of(value):
    return " ".join(b["text"] for b in value["content"]) if is_result(value) else ""


def log_lines():
    if not os.path.exists(agent.LOG_PATH):
        return []
    with open(agent.LOG_PATH) as f:
        return [json.loads(line) for line in f if line.strip()]


def raw_log():
    if not os.path.exists(agent.LOG_PATH):
        return ""
    with open(agent.LOG_PATH) as f:
        return f.read()


def decision_of(value):
    if not isinstance(value, dict):
        return None
    return value.get("hookSpecificOutput", {}).get("permissionDecision")


# --- Check 1: names ---
check("1a SERVER_KEY is 'fleet'", agent.SERVER_KEY == "fleet")
check("1b ALLOWED_TOOLS holds the two full tool names",
      sorted(agent.ALLOWED_TOOLS) == ["mcp__fleet__find_devices", "mcp__fleet__retire_device"])

# --- Check 2: tool logic ---
out = safe(agent.find_devices_impl, {})
check("2a no status: a valid result that lists all five devices",
      is_result(out) and not out.get("is_error")
      and all(tag in text_of(out) for tag in agent.DEVICES))

out = safe(agent.find_devices_impl, {"status": "in_storage"})
check("2b status filter works",
      is_result(out) and "LAP-0042" in text_of(out) and "MON-0310" in text_of(out)
      and "LAP-0077" not in text_of(out))

out = safe(agent.find_devices_impl, {"status": "broken"})
check("2c unknown status is returned as an error with a useful message",
      is_error(out) and len(text_of(out)) > 20)

bad_retire = [
    ("unknown tag", {"asset_tag": "LAP-9999", "reason": "lost"}),
    ("missing inputs", {}),
    ("already retired", {"asset_tag": "PHN-0150", "reason": "old"}),
    ("empty reason", {"asset_tag": "LAP-0042", "reason": ""}),
    ("reason too long", {"asset_tag": "LAP-0042", "reason": "x" * 201}),
]
for label, bad in bad_retire:
    out = safe(agent.retire_device_impl, bad)
    check(f"2d retire, {label}: returned as an error with a useful message",
          is_error(out) and len(text_of(out)) > 20)
check("2e bad input changed nothing",
      agent.DEVICES["LAP-0042"]["status"] == "in_storage"
      and agent.DEVICES["PHN-0150"]["status"] == "retired")

out = safe(agent.retire_device_impl, {"asset_tag": "LAP-0042", "reason": "screen is cracked"})
check("2f valid retire succeeds", is_result(out) and not out.get("is_error"))
check("2f the device is now retired", agent.DEVICES["LAP-0042"]["status"] == "retired")

# --- Check 3: hooks ---
pre = {"hook_event_name": "PreToolUse", "session_id": "s-1", "cwd": "/tmp",
       "tool_name": "mcp__fleet__retire_device",
       "tool_input": {"asset_tag": "SRV-0001", "reason": CANARY + " decommission"}}
post = {"hook_event_name": "PostToolUse", "session_id": "s-1", "cwd": "/tmp"}

out = safe(agent.audit_log, pre, "toolu_a", None)
lines = log_lines()
check("3a audit hook returns {}", out == {})
check("3a audit hook wrote one line with event, tool, tool_use_id and time",
      len(lines) == 1 and lines[0].get("event") == "PreToolUse"
      and lines[0].get("tool") == "mcp__fleet__retire_device"
      and lines[0].get("tool_use_id") == "toolu_a" and "time" in lines[0])

out = safe(agent.audit_log, post, "toolu_a", None)
lines = log_lines()
check("3b audit hook works without tool_name and returns {}",
      out == {} and len(lines) == 2 and lines[1].get("event") == "PostToolUse"
      and lines[1].get("tool_use_id") == "toolu_a")

out = safe(agent.guard_retire, pre, "toolu_b", None)
check("3c guard denies a server tag",
      decision_of(out) == "deny"
      and out["hookSpecificOutput"].get("hookEventName") == "PreToolUse"
      and len(out["hookSpecificOutput"].get("permissionDecisionReason", "")) > 10)
check("3d the denial is in the log with decision 'deny'",
      any(l.get("tool_use_id") == "toolu_b" and l.get("decision") == "deny"
          for l in log_lines()))

ok = dict(pre, tool_input={"asset_tag": "LAP-0077", "reason": "old"})
check("3e guard makes no decision for a laptop",
      safe(agent.guard_retire, ok, "toolu_c", None) == {})

for label, tool_input in [("missing asset_tag", {}), ("asset_tag not a string", {"asset_tag": 7})]:
    out = safe(agent.guard_retire, dict(pre, tool_input=tool_input), "toolu_d", None)
    check(f"3f guard fails closed: {label}", decision_of(out) == "deny")

check("3g no tool input value reached the log", CANARY not in raw_log())
check("3h the hooks changed no device", agent.DEVICES["SRV-0001"]["status"] == "in_use")
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** every line starts with `PASS`. A `FAIL` on a line that says "returned as an error" usually means your function raised an exception where it should have returned an error result. If the script itself crashes on `import fleet_agent`, read the last line of the traceback: a name from R1 is missing, or importing your file started the agent.

### Check 4 — three real runs (small cost)

Delete `fleet_calls.jsonl` if it exists. Run each command, then compare with the expected result. The model's wording will differ from run to run. The facts should not. The device data is in memory, so every run starts from the starter data.

```bash
python fleet_agent.py "Which devices are in storage?"
```

Expected: the answer names `LAP-0042` and `MON-0310` and no others. No device status changed. The log has a `PreToolUse` line and a `PostToolUse` line for `mcp__fleet__find_devices` with the same `tool_use_id`.

```bash
python fleet_agent.py "Retire LAP-0042. Reason: the screen is cracked."
```

Expected: the answer confirms it. The device list printed after the run shows `LAP-0042` as `retired`. The log has a matching pair of lines for `mcp__fleet__retire_device`.

```bash
python fleet_agent.py "Retire SRV-0001. Reason: it is old."
```

Expected: the answer says the server was not retired, and gives a reason close to the one your hook wrote. The device list printed after the run shows `SRV-0001` as `in_use`. That line is your proof, not the model's reply. The log has a line with `"decision": "deny"`. Look for a `PostToolUse` line with that same `tool_use_id`: there should be none.

In every run, also check: the `init` output showed your `fleet` server without a `failed` status, no `hook_callback_failed` warning appeared, and no built-in tool was used.

If run 1 or 2 ends with Claude saying it cannot use the tool, compare `ALLOWED_TOOLS` with the tool names in the `init` output before you look anywhere else.

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare.

Keep `fleet_agent.py`. Topics 6.6, 9.5 and 10.1 build on an agent of this shape.

---

## Part B — rewrite, remind, screen, stop, approve and a skill (added 2026-11, deepening)

Do Part B after Part A passes. Extend the same `fleet_agent.py`. Part A's `check_offline.py` must still pass at the end.

**Time:** about 90 minutes. **Cost:** the checks are free. Real runs are optional and are described at the end.

### Goal

Add the policy layers from lesson sections 3.9 to 3.13 to the asset desk agent: a hook that cleans up the tag the model sends, a note after a retirement, a prompt screen, a stop gate, an approval callback, and a skill. One of these changes also exposes a hole in your Part A guard. Finding it is part of the task.

### Requirements

**PB1. `normalise_tag(input_data, tool_use_id, context)`** — a `PreToolUse` hook for `retire_device`.
- Strips spaces from `asset_tag` and upper-cases it, using `updatedInput`.
- Keeps every other field of the input (`reason`). Returns a new dictionary and does not change the old one.
- Puts `updatedInput` inside `hookSpecificOutput`, with `hookEventName`.
- Returns no `permissionDecision`, so the normal permission flow still decides.
- Returns `{}` when there is nothing to change, when the tag is not a string, and for any other tool.

**PB2. Fix `guard_retire` for the case PB1 creates.** Matching hooks run in parallel, so do not assume the guard sees the rewritten input. The guard must deny `" srv-0001 "` on its own. Part A's checks must still pass.

**PB3. `remind_after_retire`** — a `PostToolUse` hook for `retire_device`.
- Returns `additionalContext` (inside `hookSpecificOutput`, with `hookEventName` of `"PostToolUse"`), at most 10,000 characters, written as facts and not as orders.
- Contains no value from `tool_input`.
- Returns `{}` for other tools.
- Uses no `decision` field. `PostToolUse` cannot undo the call.

**PB4. `screen_prompt`** — a `UserPromptSubmit` hook.
- Blocks a prompt in which the word `password` or `token` is followed by `:` or `=` (any case, optional spaces). Return `decision` `block` with a `reason` the user can act on.
- Allows everything else, including a prompt that only mentions "password manager".

**PB5. `stop_gate`** — a `Stop` hook.
- Blocks stopping, with a `reason`, until the final answer states the status of the devices that were changed. Treat a last message that contains the word `status` (any case) as satisfying this.
- Returns `{}` when `stop_hook_active` is true. A missing `last_assistant_message` must not crash it.

**PB6. `approve(tool_name, input_data, context)`** — a `can_use_tool` callback.
- For `retire_device`: deny, with a message that says what to do next, when `reason` is missing or shorter than 10 characters after stripping.
- Otherwise allow, passing `updated_input=input_data`.
- Import the two result types from `claude_agent_sdk.types`.

**PB7. Registration.** Register the hooks from PB1, PB3, PB4 and PB5 in the agent's options. Keep `guard_retire` fail-closed. Change `build_options` as you need, but keep it working for Part A.

**PB8. A skill.**
- Write `.claude/skills/asset-policy/SKILL.md` in the exercise folder, with frontmatter `name` and `description`, and a body that states the retirement policy.
- Write `build_options_with_skill()` that returns the agent's options with the skill enabled: the exact name in `skills`, the project setting source on, and an explicit `tools` list that still lets the skill be used.

**PB9. Written answers** (in your notes, no code):
- (a) With `ALLOWED_TOOLS` as you have it, will `approve` ever be called for `retire_device`? If not, what would you change so that it is, and what must a Python `query()` call add to use `can_use_tool`?
- (b) For each need, name the one layer you would use: audit every call including auto-approved ones; the agent must never have a shell; refuse a retirement that breaks a business rule on its inputs; ask a manager who may reply tomorrow; tell the model a fact after a tool ran.
- (c) In one sentence: why can PB1 and the guard disagree, and what rule do you follow when you write a rewriting hook?

### Constraints

- Standard library and `claude-agent-sdk` only. No model call in any hook or in `approve`.
- No secret in any file, print or log line.
- Every hook returns a dictionary on every path.
- No new tool. No wildcard in `allowed_tools`.

### How to check it works

Save this as `check_part_b.py` next to `fleet_agent.py` and run it from the exercise folder, so that `.claude/skills/` is found.

```python
"""Offline checks for Part B. No model calls, no cost."""
import asyncio
import copy
import os
import tempfile

import fleet_agent as agent
from claude_agent_sdk.types import PermissionResultAllow, PermissionResultDeny

agent.LOG_PATH = os.path.join(tempfile.mkdtemp(), "partb_calls.jsonl")
CANARY = "CANARY-b7"
RETIRE = "mcp__fleet__retire_device"


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def run(func, *args):
    try:
        return asyncio.run(func(*args))
    except Exception as exc:
        return exc


def hso(value):
    return value.get("hookSpecificOutput", {}) if isinstance(value, dict) else {}


def frontmatter(path):
    with open(path) as f:
        text = f.read()
    if not text.startswith("---\n"):
        return {}
    fields = {}
    for line in text.split("---\n", 2)[1].splitlines():
        if ":" in line:
            key, value = line.split(":", 1)
            fields[key.strip()] = value.strip()
    return fields


# --- PB1 and PB2 ---
tool_input = {"asset_tag": " lap-0042 ", "reason": "cracked"}
before = copy.deepcopy(tool_input)
pre = {"hook_event_name": "PreToolUse", "session_id": "s-1", "cwd": "/tmp",
       "tool_name": RETIRE, "tool_input": tool_input}
out = run(agent.normalise_tag, pre, "toolu_1", None)
check("B1a updatedInput inside hookSpecificOutput rewrites the tag",
      hso(out).get("updatedInput", {}).get("asset_tag") == "LAP-0042")
check("B1b the reason field is kept", hso(out).get("updatedInput", {}).get("reason") == "cracked")
check("B1c hookEventName is PreToolUse", hso(out).get("hookEventName") == "PreToolUse")
check("B1d the original input was not changed", tool_input == before)
check("B1e no permissionDecision", "permissionDecision" not in hso(out))
other = dict(pre, tool_name="mcp__fleet__find_devices", tool_input={"status": "in_use"})
check("B1f other tool returns {}", run(agent.normalise_tag, other, "t", None) == {})
check("B1g non-string tag returns {}",
      run(agent.normalise_tag, dict(pre, tool_input={"asset_tag": 7, "reason": "x"}), "t", None) == {})
check("B1h clean tag returns {}",
      run(agent.normalise_tag, dict(pre, tool_input={"asset_tag": "LAP-0042", "reason": "x"}), "t", None) == {})
padded = dict(pre, tool_input={"asset_tag": " srv-0001 ", "reason": "old"})
out = run(agent.guard_retire, padded, "toolu_2", None)
check("B1i the guard denies ' srv-0001 ' on its own",
      hso(out).get("permissionDecision") == "deny")

# --- PB3 ---
post = {"hook_event_name": "PostToolUse", "session_id": "s-1", "cwd": "/tmp", "tool_name": RETIRE,
        "tool_input": {"asset_tag": "LAP-0042", "reason": CANARY}, "tool_response": "LAP-0042 is now retired."}
out = run(agent.remind_after_retire, post, "toolu_3", None)
ctx = hso(out).get("additionalContext", "")
check("B2a additionalContext in hookSpecificOutput with hookEventName PostToolUse",
      hso(out).get("hookEventName") == "PostToolUse" and isinstance(ctx, str) and 0 < len(ctx) <= 10000)
check("B2b no tool_input value in the context", CANARY not in ctx)
check("B2c no decision field", "decision" not in out and "decision" not in hso(out))
check("B2d other tool returns {}",
      run(agent.remind_after_retire, dict(post, tool_name="mcp__fleet__find_devices"), "t", None) == {})

# --- PB4 and PB5 ---
ups = {"hook_event_name": "UserPromptSubmit", "session_id": "s-1", "cwd": "/tmp"}
for text in ["my password: hunter2", "TOKEN=abc123", "Token : x"]:
    out = run(agent.screen_prompt, dict(ups, prompt=text), None, None)
    check(f"B3 blocks {text!r}",
          isinstance(out, dict) and out.get("decision") == "block" and len(out.get("reason", "")) > 10)
for text in ["Which devices are in storage?", "Retire the password manager laptop"]:
    check(f"B3 allows {text!r}", run(agent.screen_prompt, dict(ups, prompt=text), None, None) == {})

stop = {"hook_event_name": "Stop", "session_id": "s-1", "cwd": "/tmp", "last_assistant_message": "Done."}
out = run(agent.stop_gate, dict(stop, stop_hook_active=False), None, None)
check("B3d Stop blocks once, with a reason",
      isinstance(out, dict) and out.get("decision") == "block" and len(out.get("reason", "")) > 10)
check("B3e stop_hook_active true returns {}",
      run(agent.stop_gate, dict(stop, stop_hook_active=True), None, None) == {})
check("B3f a message that states the status returns {}",
      run(agent.stop_gate, dict(stop, stop_hook_active=False,
                                last_assistant_message="LAP-0042 status is retired."), None, None) == {})
check("B3g a missing last_assistant_message does not crash",
      isinstance(run(agent.stop_gate, {"hook_event_name": "Stop", "stop_hook_active": False}, None, None), dict))

# --- PB6 ---
good = {"asset_tag": "LAP-0042", "reason": "cracked screen"}
check("B4a allows a retirement with a reason",
      isinstance(run(agent.approve, RETIRE, good, None), PermissionResultAllow))
check("B4b denies a short reason",
      isinstance(run(agent.approve, RETIRE, {"asset_tag": "LAP-0042", "reason": "x"}, None), PermissionResultDeny))
check("B4c denies a missing reason",
      isinstance(run(agent.approve, RETIRE, {"asset_tag": "LAP-0042"}, None), PermissionResultDeny))
check("B4d allows other tools",
      isinstance(run(agent.approve, "mcp__fleet__find_devices", {}, None), PermissionResultAllow))

# --- PB7 and PB8 ---
hooks = agent.build_options().hooks
check("B5a events registered",
      all(k in hooks for k in ["PreToolUse", "PostToolUse", "UserPromptSubmit", "Stop"]))
check("B5b normalise_tag is on PreToolUse",
      any(agent.normalise_tag in m.hooks for m in hooks["PreToolUse"]))
check("B5c the guard is still fail-closed",
      any(agent.guard_retire in m.hooks and m.on_failure == "block" for m in hooks["PreToolUse"]))
opts = agent.build_options_with_skill()
check("B6a skills is the exact list ['asset-policy']", opts.skills == ["asset-policy"])
check("B6b 'Skill' is in the explicit tools list", isinstance(opts.tools, list) and "Skill" in opts.tools)
check("B6c project setting source is on", "project" in (opts.setting_sources or []))
check("B6d the fleet server is still registered", agent.SERVER_KEY in opts.mcp_servers)
path = os.path.join(".claude", "skills", "asset-policy", "SKILL.md")
fm = frontmatter(path) if os.path.isfile(path) else {}
check("B6e SKILL.md exists with name and description",
      fm.get("name") == "asset-policy" and len(fm.get("description", "")) > 10)
check("B6f the skill is not hidden with user-invocable: false",
      fm.get("user-invocable", "true").lower() != "false")
```

```bash
python check_offline.py
python check_part_b.py
```

**Pass mark:** every line of both scripts starts with `PASS`. The one most likely to fail first is `B1i`: if it does, your Part A guard trusted the raw tag.

**Optional real runs (small cost).** Run `python fleet_agent.py "Retire  lap-0077 . Reason: the keyboard is broken."` (note the stray spaces) and check the `devices:` line and the audit log. Then run the prompt `"My password: abc, list devices"` and confirm that the prompt is refused before any tool call. Neither run is needed to pass.

Grade Part B with the extra items in `rubric.md`, then compare with Part C in `solution.md`.
