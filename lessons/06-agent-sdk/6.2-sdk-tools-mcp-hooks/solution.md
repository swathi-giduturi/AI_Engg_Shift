Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 6.2 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and `debug.md`, and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the IT asset desk agent

### A.1 Reference `fleet_agent.py`

```python
"""IT asset desk agent. Learning prototype, not production. All data is synthetic."""
import asyncio
import json
import sys
import time
from typing import Annotated, Any

from claude_agent_sdk import (
    ClaudeAgentOptions, ClaudeSDKClient, HookMatcher, ResultMessage, SystemMessage,
    create_sdk_mcp_server, tool,
)

DEVICES = {  # synthetic data
    "LAP-0042": {"model": "Laptop 14", "status": "in_storage"},
    "LAP-0077": {"model": "Laptop 16", "status": "in_use"},
    "MON-0310": {"model": "Monitor 27", "status": "in_storage"},
    "SRV-0001": {"model": "Rack server", "status": "in_use"},
    "PHN-0150": {"model": "Desk phone", "status": "retired"},
}

STATUSES = ["in_use", "in_storage", "retired"]

SERVER_KEY = "fleet"
RETIRE_TOOL = "mcp__fleet__retire_device"
ALLOWED_TOOLS = ["mcp__fleet__find_devices", RETIRE_TOOL]
LOG_PATH = "fleet_calls.jsonl"
PROTECTED_PREFIX = "SRV-"
MAX_REASON_LENGTH = 200


# ---------- tool logic: plain functions, testable without a model ----------

def _text(message: str, is_error: bool = False) -> dict[str, Any]:
    result: dict[str, Any] = {"content": [{"type": "text", "text": message}]}
    if is_error:
        result["is_error"] = True
    return result


async def find_devices_impl(args: dict[str, Any]) -> dict[str, Any]:
    status = args.get("status")
    if status is not None and status not in STATUSES:
        return _text(
            f"Unknown status {status!r}. Use one of: {', '.join(STATUSES)}, "
            "or leave status out to list every device.", is_error=True)
    found = [(tag, d) for tag, d in DEVICES.items()
             if status is None or d["status"] == status]
    if not found:
        return _text(f"No devices with status {status}.")
    return _text("\n".join(f"{tag}: {d['model']} ({d['status']})" for tag, d in found))


async def retire_device_impl(args: dict[str, Any]) -> dict[str, Any]:
    asset_tag = args.get("asset_tag")
    reason = args.get("reason")
    if not isinstance(asset_tag, str) or asset_tag not in DEVICES:
        return _text(
            f"No device with asset tag {asset_tag!r}. Tags look like LAP-0042. "
            "Call find_devices to see valid tags. Do not guess one.", is_error=True)
    if not isinstance(reason, str) or not reason.strip() or len(reason) > MAX_REASON_LENGTH:
        return _text(
            f"reason must be a non-empty sentence of at most {MAX_REASON_LENGTH} characters. "
            "Call the tool again with a short reason.", is_error=True)
    if DEVICES[asset_tag]["status"] == "retired":
        return _text(
            f"{asset_tag} is already retired. Do not retry. Tell the user.", is_error=True)
    DEVICES[asset_tag]["status"] = "retired"
    return _text(f"{asset_tag} is now retired.")


# ---------- the tools and the in-process server ----------

@tool(
    "find_devices",
    "List devices in the IT asset register, one line per device: asset tag, model, status. "
    "Use this to find asset tags, or to answer which devices are in a given status. "
    "Leave status out to list every device.",
    {
        "type": "object",
        "properties": {
            "status": {
                "type": "string",
                "enum": STATUSES,
                "description": "Only list devices with this status. Optional.",
            },
        },
        "required": [],
    },
)
async def find_devices(args: dict[str, Any]) -> dict[str, Any]:
    return await find_devices_impl(args)


@tool(
    "retire_device",
    "Mark one device as retired in the IT asset register. Use this only when the user "
    "clearly asks to retire a named device. This cannot be undone with these tools.",
    {
        "asset_tag": Annotated[str, "Exact asset tag of the device, for example LAP-0042"],
        "reason": Annotated[str, "One short sentence, at most 200 characters, saying why"],
    },
)
async def retire_device(args: dict[str, Any]) -> dict[str, Any]:
    return await retire_device_impl(args)


fleet_server = create_sdk_mcp_server(
    name="fleet",
    version="1.0.0",
    tools=[find_devices, retire_device],
)


# ---------- hooks ----------

def write_record(record: dict[str, Any]) -> None:
    with open(LOG_PATH, "a") as f:
        f.write(json.dumps(record) + "\n")


def _record(input_data, tool_use_id):
    return {"time": time.time(), "event": input_data.get("hook_event_name"),
            "tool": input_data.get("tool_name"), "tool_use_id": tool_use_id}


async def audit_log(input_data, tool_use_id, context):
    try:
        write_record(_record(input_data, tool_use_id))
    except OSError as exc:
        print(f"WARNING: audit log write failed: {exc}", file=sys.stderr)
    return {}


async def guard_retire(input_data, tool_use_id, context):
    asset_tag = input_data.get("tool_input", {}).get("asset_tag")
    if not isinstance(asset_tag, str):
        reason = "retire_device needs an asset_tag string. Call it again with a valid tag."
    elif asset_tag.upper().startswith(PROTECTED_PREFIX):
        reason = ("Servers (asset tags starting with SRV-) must not be retired by this agent. "
                  "Do not retry. Tell the user to contact the infrastructure team.")
    else:
        return {}
    record = _record(input_data, tool_use_id)
    record["decision"] = "deny"
    write_record(record)
    return {"hookSpecificOutput": {
        "hookEventName": input_data["hook_event_name"],
        "permissionDecision": "deny",
        "permissionDecisionReason": reason}}


# ---------- the agent ----------

def build_options() -> ClaudeAgentOptions:
    return ClaudeAgentOptions(
        setting_sources=[],
        tools=[],
        max_turns=8,
        mcp_servers={SERVER_KEY: fleet_server},
        allowed_tools=ALLOWED_TOOLS,
        hooks={
            "PreToolUse": [
                HookMatcher(matcher="^mcp__", hooks=[audit_log]),
                HookMatcher(matcher=RETIRE_TOOL, hooks=[guard_retire], on_failure="block"),
            ],
            "PostToolUse": [HookMatcher(matcher="^mcp__", hooks=[audit_log])],
            "PostToolUseFailure": [HookMatcher(matcher="^mcp__", hooks=[audit_log])],
        },
    )


def _server_status(server):
    return server.get("status") if isinstance(server, dict) else None


async def main(task: str) -> None:
    async with ClaudeSDKClient(options=build_options()) as client:
        await client.query(task)
        async for message in client.receive_response():
            if isinstance(message, SystemMessage):
                if message.subtype == "init":
                    for server in message.data.get("mcp_servers", []):
                        print("server:", server)
                        if _server_status(server) in ("failed", "needs-auth"):
                            print("STOP: an MCP server is not usable.")
                            return
                elif message.data.get("tag") == "hook_callback_failed":
                    print("WARNING: a hook failed. Check the guard and the audit log.")
            elif isinstance(message, ResultMessage):
                if message.subtype == "success":
                    print(message.result)
                else:
                    print(f"[run ended without a result: {message.subtype}]")


if __name__ == "__main__":
    try:
        asyncio.run(main(sys.argv[1]))
    finally:
        print("devices:", {tag: d["status"] for tag, d in DEVICES.items()})
```

### A.2 The reasoning for each decision

**Logic in `_impl` functions, handlers one line long.** The lesson says to test hooks by calling them directly. The same idea works for tools, but only if the logic is in a plain function. The lesson does not say what `@tool` returns, so the reference never calls a decorated object directly. `check_offline.py` and the agent run the same logic.

**Two schema forms, on purpose.** `find_devices` has an optional input. The dictionary form (`{"status": str}`) makes every key required, so it would be wrong here (common mistake 6). The reference passes a full JSON Schema dictionary, leaves `status` out of `required`, and reads it with `args.get()`. The full form also allows `enum`. `retire_device` has two required inputs, so the short dictionary form with `Annotated` descriptions is enough.

**The handler checks `status` again although the schema has an `enum`.** The lesson does not say that the SDK rejects a value outside the enum before the handler runs. Do not rely on something you have not confirmed. The check is one line.

**Errors are returned, never raised.** An uncaught exception reaches Claude as raw exception text. `args["asset_tag"]` with a missing key would give Claude a message that is only `'asset_tag'`. The reference uses `args.get()`, validates, and returns `"is_error": True` with what went wrong and what to do next (common mistakes 4 and 5).

**Validate first, change state last.** `retire_device_impl` runs all three checks before the one line that changes `DEVICES`. That is why check 2e passes.

**An empty search is a normal result.** "No devices with status X" is a true answer, not a failure. Marking it as an error would push Claude to retry.

**Names as constants.** `ALLOWED_TOOLS` and the guard's matcher both use `RETIRE_TOOL`. The name is typed once. The form is `mcp__<key>__<tool>`, where the key is `SERVER_KEY`, not the `name=` passed to `create_sdk_mcp_server` (they are equal here, which hides the difference, so know which one counts).

**Full names, no wildcard.** `mcp__fleet__*` would also approve any tool added to the server later. With a state-changing tool on the server, listing each name makes that a decision someone has to take.

**`tools=[]`.** It removes every built-in tool from Claude's context. This agent has no reason to read files or run commands. It also closes the route the lab showed in step 11: there is no Bash to go around the guard. MCP tools are not affected by `tools`.

**`setting_sources=[]`.** Without it, hooks from your 4.4 settings files would also fire, and a denial could come from a hook you forgot about (common mistake 10).

**Three event keys for the audit hook.** `PreToolUse` records the request, `PostToolUse` the result, `PostToolUseFailure` a failed tool. The matcher `"^mcp__"` covers every MCP tool. With `tools=[]` there are no built-in calls to miss.

**The log line leaves out `tool_input`.** The `reason` text is written by the model from what a user typed, so it can hold anything. The log keeps event, tool, `tool_use_id` and time, and joins before to after on `tool_use_id` (common mistake 12). Check 3g proves it with a marker string.

**`.get` for `tool_name` and `hook_event_name` in the record.** `tool_name` is documented for `PreToolUse` and `PostToolUse` input. `.get` stays as a defence for `PostToolUseFailure` (which the audit hook is also registered on), for other events, and for version drift. The audit hook must not crash on any of them.

**The audit hook swallows a failed write and warns.** If the write raised, the hook would fail, your program would get `hook_callback_failed`, and the call would go ahead anyway. Catching `OSError` gives a clear message on stderr. This is a choice with a cost: a full disk now means calls run unlogged. A stricter team would put `on_failure="block"` on the audit matcher so that "no log" means "no action". Say which you chose and why.

**The guard writes its own log line when it denies.** Several matching hooks run in parallel, and `audit_log` cannot know what `guard_retire` decided. The hook that decides is the one that can record the decision. Each hook works on its own.

**The guard fails closed, in two ways.** Inside the function, a missing or non-string `asset_tag` is denied, not waved through. Outside it, `on_failure="block"` means that if the function crashes (for example the log write fails inside the guard), the call is blocked. Every path ends in a `return` of a dictionary (common mistake 9).

**`.upper()` on the tag.** `srv-0001` would be refused by the tool anyway, because tags are matched exactly. The guard does not depend on that. A guard that relies on another component's behaviour stops working when that component changes.

**The guard's matcher is the exact tool name.** A matcher sees only tool names, so the `SRV-` rule cannot go there. The matcher picks the tool, and the callback reads `tool_input` (common mistake 8).

**The R3 question: would you keep the rule only in the hook?** No. A hook is a policy layer, not a security boundary. In production the tool itself should also refuse to retire a server, because the same tool may be reached by another agent or program that has no hook. The exercise leaves the tool willing so that the third real run proves the hook.

**`max_turns=8`.** A cost cap, from 6.1. Two cautions from the lessons: hooks may not fire when the agent hits this limit, and 6.1 says a single-shot `query()` raises after the error result. Whether `ClaudeSDKClient` also raises was not confirmed. That is why the device list is printed in a `finally` block: it prints however the run ends.

**Subtype before result.** Only the `success` subtype has a result (6.1). Any other subtype is printed as "ended without a result", so a stopped run cannot look like an answer.

**The startup check.** A failed server raises nothing. For an in-process server a failure is unlikely, but the same loop will later hold your stdio ticket server, where it is common. `_server_status` is defensive because the lesson did not record the exact shape of each entry. If your run never prints a `server:` line, the `init` message did not arrive through `receive_response()` in your version. Note it and check the docs.

**Proof by state.** The `devices:` line comes from your program's own memory, not from the model. In run 3, `SRV-0001` still showing `in_use` is the proof that the tool did not run.

### A.3 What the reference still does not do

- The `SRV-` rule is enforced only in the hook (see above).
- The log write is a blocking file write inside an async function.
- Nothing records who asked for a retirement. Topic 10.7 covers audit logs that answer "who".
- There is no approval step for a retirement. Topic 10.6 covers that.
- Tool annotations are not set. They would be metadata only, not protection.

---

## Part B — Debug task: the leave-desk agent

### Fault 1 — the names in `ALLOWED_TOOLS` do not exist (common mistake 2, which shows up as mistake 1)

**Cause.** The server key is `"hr.leave"`. In a tool's full name, a `.` in the key becomes `_`. So the real names are `mcp__hr_leave__get_balance` and `mcp__hr_leave__book_leave`, exactly as the bug report's `tools:` line shows. `ALLOWED_TOOLS` keeps the dot, so it pre-approves two names that no tool has. An MCP tool without permission can be seen but not called, and nothing raises.

**Fix.**

```python
ALLOWED_TOOLS = ["mcp__hr_leave__get_balance", "mcp__hr_leave__book_leave"]
```

**Reasoning.** The evidence was in the symptom: the server did not fail, and the printed names differed from the listed names by one character. That separates "server did not connect" from "tool not permitted". Renaming the key to `"hr_leave"` is an equally good fix, and arguably better, because the key and the names then look alike. Changing the key to `"leave"` also works but changes every name. A wildcard, `"mcp__hr_leave__*"`, passes scenario 1 too. With a state-changing tool on the server, listing names is the tighter choice. Note what is not the cause: `name="leave"` in `create_sdk_mcp_server` plays no part in the tool name.

### Fault 2 — a hook path that returns nothing, and a guard that fails open (common mistake 9)

**Cause.** `guard_long_leave` only handles `isinstance(days, int)`. The `days` input is a float in the schema, so "12.5" arrives as a float. The function reaches its end and returns `None`. A callback path that returns nothing counts as a failed hook. The `HookMatcher` for the guard has no `on_failure="block"`, so a failed hook does not block: the booking goes ahead and the program only receives a `hook_callback_failed` message. Bookings of 2.5 days fail the hook in the same way, which is harmless but hides the real problem in noise.

**Fix, part 1 — the function.**

```python
async def guard_long_leave(input_data, tool_use_id, context):
    if not input_data.get("tool_name", "").endswith("__book_leave"):
        return {}
    days = input_data["tool_input"].get("days")
    if isinstance(days, bool) or not isinstance(days, (int, float)):
        reason = "book_leave needs days as a number. Call it again with a valid number."
    elif days > MAX_DAYS_WITHOUT_APPROVAL:
        reason = (f"Bookings over {MAX_DAYS_WITHOUT_APPROVAL} days need a manager. "
                  "Do not retry. Tell the user to ask their manager.")
    else:
        return {}
    return {"hookSpecificOutput": {
        "hookEventName": input_data["hook_event_name"],
        "permissionDecision": "deny",
        "permissionDecisionReason": reason}}
```

**Fix, part 2 — the registration (task step 5).**

```python
                HookMatcher(matcher="^mcp__", hooks=[guard_long_leave], on_failure="block"),
```

**Reasoning.** Part 1 makes every path return a dictionary and makes the unknown case a deny, not a pass. A guard should say yes only to inputs it understands. Part 2 answers the question in task step 5: if this guard gets a new bug tomorrow, the call is blocked, not waved through. With only part 2, every half-day booking would be blocked, which is safe but wrong. With only part 1, the next bug fails open again. You need both. `on_failure="block"` needs Python SDK 0.2.177 or later.

This matcher covers every MCP tool, so a crash in the guard would also block `get_balance`. The first line of the function returns `{}` for other tools, so that needs a crash before that line. A tighter registration is `matcher="mcp__hr_leave__book_leave"`.

The symptom also shows why you test a hook directly: the 12-day demo passed, and only a second input found the hole.

### Fault 3 — exceptions escape the tool handler (common mistake 5)

**Cause.** `get_balance_impl` reads `args["employee_id"]` and `BALANCES[employee_id]` with no checks. An unknown ID raises `KeyError`. The agent loop does not stop: the server turns the exception into an error result that holds the raw exception message. For a `KeyError` that message is only the key, `'E-999'`. Claude gets nothing it can act on, so it may retry or pass the fragment on to the user.

**Fix.**

```python
async def get_balance_impl(args: dict[str, Any]) -> dict[str, Any]:
    employee_id = args.get("employee_id")
    if employee_id not in BALANCES:
        return _text(f"No employee with ID {employee_id!r}. IDs look like E-101. "
                     "Ask the user to check the ID. Do not guess another one.", is_error=True)
    return _text(f"{employee_id} has {BALANCES[employee_id]} days of leave left.")
```

**Reasoning.** Catch the failure yourself and return `"is_error": True` with a message you wrote. The fix copies the pattern that `book_leave_impl` already uses in the same file, so the two tools now fail in the same way. `args.get` also covers the second repro line, a call with no `employee_id` at all. A broad `try` / `except Exception` around the body, as in the lesson's section 6, is also correct. The explicit check gives a better message for the case you know about.

### What was not a fault

- `name="leave"` differing from the key `"hr.leave"`. Allowed. Only the key counts for tool names.
- `log_call`. It returns `{}` on every path and leaves `tool_input` out.
- `matcher="^mcp__"` on the guard. It works, because the function filters on `tool_name` itself. It is wider than needed (see fault 2).
- `tools=[]` and `setting_sources=[]`. Both are deliberate and correct.
- `{"days": float}`. Correct for half days. It is the reason fault 2 matters.

### Expected `repro.py` output after all fixes

```text
$ python repro.py 1
mcp__hr_leave__get_balance -> pre-approved: True
mcp__hr_leave__book_leave -> pre-approved: True
```

Scenario 2: `12` and `12.5` return the deny dictionary with the "need a manager" reason. `3` and `2.5` return `{}`. `None` returns the deny dictionary with the "needs days as a number" reason.

Scenario 3: two `returned:` lines, each a dictionary with a `content` list and `'is_error': True`.

---

## Part C — Exercise Part B: the policy layers (added 2026-11, deepening)

### C.1 Changes to `fleet_agent.py`

Add to the imports at the top:

```python
import re
from claude_agent_sdk.types import PermissionResultAllow, PermissionResultDeny
```

Change one line in `guard_retire` (PB2). The branch that tests the prefix becomes:

```python
    elif asset_tag.strip().upper().startswith(PROTECTED_PREFIX):
```

Add the new hooks and the callback after `guard_retire`:

```python
SECRET_PROMPT = re.compile(r"(password|token)\s*[:=]", re.IGNORECASE)


async def normalise_tag(input_data, tool_use_id, context):
    if input_data.get("tool_name") != RETIRE_TOOL:
        return {}
    tool_input = input_data.get("tool_input", {})
    tag = tool_input.get("asset_tag")
    if not isinstance(tag, str):
        return {}
    cleaned = tag.strip().upper()
    if cleaned == tag:
        return {}
    return {"hookSpecificOutput": {
        "hookEventName": input_data["hook_event_name"],
        "updatedInput": {**tool_input, "asset_tag": cleaned}}}


async def remind_after_retire(input_data, tool_use_id, context):
    if input_data.get("tool_name") != RETIRE_TOOL:
        return {}
    return {"hookSpecificOutput": {
        "hookEventName": "PostToolUse",
        "additionalContext": "Retired devices stay in the register with status retired. "
                             "Server asset tags start with SRV-."}}


async def screen_prompt(input_data, tool_use_id, context):
    if SECRET_PROMPT.search(input_data.get("prompt", "")):
        return {"decision": "block",
                "reason": "Do not put passwords or tokens in a prompt. "
                          "Remove the secret and ask again."}
    return {}


async def stop_gate(input_data, tool_use_id, context):
    if input_data.get("stop_hook_active"):
        return {}
    if "status" in (input_data.get("last_assistant_message") or "").lower():
        return {}
    return {"decision": "block",
            "reason": "State the final status of every device you changed before you stop."}


async def approve(tool_name, input_data, context):
    if tool_name == RETIRE_TOOL:
        reason = input_data.get("reason")
        if not isinstance(reason, str) or len(reason.strip()) < 10:
            return PermissionResultDeny(
                message="A retirement needs a reason of at least 10 characters. "
                        "Ask the user for one.")
    return PermissionResultAllow(updated_input=input_data)
```

Replace `build_options` from A.1 with this, and add `build_options_with_skill`:

```python
def _hooks():
    return {
        "PreToolUse": [
            HookMatcher(matcher="^mcp__", hooks=[audit_log]),
            HookMatcher(matcher=RETIRE_TOOL, hooks=[normalise_tag]),
            HookMatcher(matcher=RETIRE_TOOL, hooks=[guard_retire], on_failure="block"),
        ],
        "PostToolUse": [
            HookMatcher(matcher="^mcp__", hooks=[audit_log]),
            HookMatcher(matcher=RETIRE_TOOL, hooks=[remind_after_retire]),
        ],
        "PostToolUseFailure": [HookMatcher(matcher="^mcp__", hooks=[audit_log])],
        "UserPromptSubmit": [HookMatcher(hooks=[screen_prompt])],
        "Stop": [HookMatcher(hooks=[stop_gate])],
    }


def build_options(**overrides) -> ClaudeAgentOptions:
    settings = dict(
        setting_sources=[],
        tools=[],
        max_turns=8,
        mcp_servers={SERVER_KEY: fleet_server},
        allowed_tools=ALLOWED_TOOLS,
        hooks=_hooks(),
    )
    settings.update(overrides)
    return ClaudeAgentOptions(**settings)


def build_options_with_skill() -> ClaudeAgentOptions:
    return build_options(setting_sources=["project"], tools=["Skill"], skills=["asset-policy"])
```

`.claude/skills/asset-policy/SKILL.md`:

```markdown
---
name: asset-policy
description: Explain the IT asset desk retirement policy. Use when the user asks which devices may be retired or why a retirement was refused.
---

Retirement policy for the IT asset desk:
- Laptops (LAP-), monitors (MON-) and phones (PHN-) may be retired when the user gives a reason.
- Servers (SRV-) are never retired by this agent. Send the user to the infrastructure team.
- A retired device keeps its record. Its status becomes retired.
```

### C.2 The reasoning for each decision

**PB1 and PB2 are one design decision, not two.** `normalise_tag` and `guard_retire` match the same call, so they run in parallel and neither sees the other's output. The guard sees the raw `" srv-0001 "`. In Part A it tested `asset_tag.upper().startswith("SRV-")`, and a leading space defeats that test. If the rewriter then cleaned the tag to `SRV-0001`, the tool would receive a server tag that the guard had waved through. Check `B1i` exists to catch exactly this. The fix is one `.strip()`. The rule to keep: a guard must be safe on the original input, and a rewriter must never be what makes a guarded value appear. The parallel running is documented; that the guard sees the original is our reading of "write each hook to act independently".

**`updatedInput` copies the other fields.** It replaces the whole input, so `{**tool_input, "asset_tag": cleaned}` keeps `reason`. A dictionary with only `asset_tag` would fail schema validation (common mistake 17). It sits inside `hookSpecificOutput`, with `hookEventName`.

**No `permissionDecision` in the rewriter.** Without it the new input still goes through normal permission evaluation, which here means the allow rule. Adding `"allow"` would auto-approve the call and make the rewriter a permission layer that nobody expects. It would still lose to the guard's `deny`, because `deny` wins when hooks disagree.

**The rewriter is not fail-closed.** If it crashes, the call runs with the raw tag. That is acceptable only because the guard is fail-closed and safe on the raw input. This is the second reason PB2 matters.

**`remind_after_retire` states facts and uses no tool input.** The docs advise factual statements rather than orders, and `additionalContext` is appended to the result Claude sees. Copying the model-written `reason` into it would put arbitrary text back into the context. The hook has no `decision`: `PostToolUse` cannot undo a call, and `decision: "block"` there only adds a reason next to the original result.

**`screen_prompt` blocks on a pattern, not on a word.** `password:` and `token=` look like a secret being pasted. The word alone would block "retire the password manager laptop". A regular expression is crude: it misses a secret written in other ways. It is a seatbelt, not a data-loss control. The callback has the default `UserPromptSubmit` timeout of 30 s, and a timeout blocks the prompt, so the function does no slow work.

**`stop_gate` checks `stop_hook_active` first.** Claude Code caps consecutive continuations at 8, but a loop up to the cap still costs eight paid turns. Returning `{}` when the flag is true means the gate blocks at most once per stop. The "status" test lets a good answer through at once. `(input_data.get("last_assistant_message") or "")` survives a missing or `None` value.

**`approve` is plain logic that is easy to test.** It returns `PermissionResultAllow(updated_input=input_data)` for the normal case (before Claude Code v2.1.207 an allow without updated input was rejected) and a deny whose message tells the model what to do. It does not read a person's answer, so the check calls it directly.

**`build_options(**overrides)`.** One place builds the options, and the skill variant overrides three fields. A copy of the whole options block would drift.

**`build_options_with_skill`.** The `skills` list takes exact names (a wildcard raises `ValueError` before the session starts). `setting_sources=["project"]` is what lets the SDK find the file; with `[]` no skill loads. The explicit `tools` list is `["Skill"]` because the docs say to include `"Skill"` when you pass a `tools` list: `tools=[]` would leave the model no way to use the skill. This enables the project source, so settings-file hooks from 4.4 can fire again; know that when a denial surprises you (common mistake 10). Setting `skills` adds the enabled skills to `allowed_tools` for you. The skill file's `description` says when to use it, because the model chooses a skill from that text.

### C.3 Written answers (PB9)

**(a)** No. `ALLOWED_TOOLS` contains `mcp__fleet__retire_device`, an allow rule, and a call approved by an allow rule never reaches `can_use_tool` (step 5 comes before step 6). To route `retire_device` to the callback, remove it from `allowed_tools` and keep `find_devices` there. The call then reaches step 6 in `default` mode. The guard hook still runs first. A Python `query()` call that uses `can_use_tool` needs a streaming prompt (an async generator of `{"type": "user", ...}` messages) and a dummy `PreToolUse` hook returning `{"continue_": True}`. This lesson did not confirm what `ClaudeSDKClient` needs; check the docs.

**(b)** Audit every call including auto-approved ones: a `PreToolUse` and `PostToolUse` hook, because hooks run for those calls too. The agent must never have a shell: remove it from context (`tools=[]` or a bare name in `disallowed_tools`). Refuse a retirement that breaks a rule on its inputs: a `PreToolUse` deny hook, fail-closed (and the same rule in the tool in production). Ask a manager who may reply tomorrow: a `PreToolUse` hook that returns `defer`, resumed with the same session id. Tell the model a fact after a tool ran: `additionalContext` in a `PostToolUse` hook.

**(c)** Matching hooks run in parallel and do not see each other's output, so a guard can judge a different input from the one the tool finally receives; write every guard to be safe on the raw input, and treat a rewriter as cleanup only.

### C.4 What this still does not do

- `screen_prompt` is a pattern match. It will miss many secrets.
- `approve` is not wired into the run. Wiring it needs the streaming-prompt workaround and a change to `allowed_tools`, and it has not been run.
- The `defer` route is described, not built. It needs non-interactive mode.
- No check of the skill's effect on a real run. Run `fleet_agent.py` with `build_options_with_skill()` and read the init `skills` list to confirm that `asset-policy` loaded.

---

## Part D — Debug fault 4: the rounding hook (added 2026-11, deepening)

### Fault 4 — `updatedInput` replaces the whole input, and the hook sends only one field (common mistake 17)

**Cause.** `round_days` returns `"updatedInput": {"days": round(days * 2) / 2}`. `updatedInput` replaces the whole tool input. The new input has no `employee_id`, so the tool's schema check fails, and the tool result says `returned updatedInput that failed schema validation`. The rounding itself is right, which is why the direct call looked healthy. The extra clue in the symptom was that the new input had fewer keys than the old one.

**Fix.**

```python
    return {"hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "updatedInput": {**tool_input, "days": round(days * 2) / 2}}}
```

Expected output of `repro_extra.py` after the fix:

```text
updatedInput: {'employee_id': 'E-103', 'days': 2.5}
keys kept: ['days', 'employee_id']
original: {'employee_id': 'E-103', 'days': 2.3}
```

**Reasoning.** The spread copies every field and then overrides one. It builds a new dictionary, so the original (`days` still 2.3) is untouched. The placement was already correct (inside `hookSpecificOutput`), which is the other half of the same mistake and was not the fault here.

**`permissionDecision: "allow"`?** It would auto-approve the rewritten call, still subject to deny and ask rules. Without it, the new input goes through normal permission evaluation, which here means the allow rule that already approves `book_leave`. So adding `allow` changes nothing in this agent and quietly turns the rounding hook into a permission layer. Leave it out. If you did add it, the hook should still lose to a guard that returns `deny`.

**What was not a fault.** The matcher is the exact tool name, which is right. The `bool` test before the number test is right, because `True` is an `int` in Python. Returning `{}` for a non-number is right: the guard from fault 2 denies a non-number, and a rounding hook should not make that decision.
