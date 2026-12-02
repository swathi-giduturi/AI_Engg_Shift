Not run by the content team: the code below has not been executed; if a step or check fails, compare against the current docs listed in resources.md.

# 10.6 Debug task — four faults in an approval gate

The file below looks like a working gate and passes a quick read. It has three planted faults. (A fourth fault, added 2026-11 in the deepening, is in a second small file at the end of this page: "Part 2".) Each matches a common mistake from the lesson. You get symptoms only. Find each fault, fix it, and prove the fix.

Work in the lab's virtual environment. Save the code as `debug_gate.py`. Environment variables select the behaviour, as in the lab: `APPROVER_MODE` (`yes`, `no`, `silent`), `APPROVAL_TIMEOUT_SECONDS`, `TASK`, `PERMISSION_MODE`. Never put a real secret in a file. The `.env` file in the symptoms is a throwaway file with the word "test" in it.

```python
import asyncio
import os

from claude_agent_sdk import ClaudeAgentOptions, ResultMessage, query
from claude_agent_sdk.types import (
    HookMatcher,
    PermissionResultAllow,
    PermissionResultDeny,
    ToolPermissionContext,
)

READ_ONLY = {"Read", "Glob", "Grep"}
APPROVAL_TIMEOUT_SECONDS = float(os.environ.get("APPROVAL_TIMEOUT_SECONDS", "10"))


async def can_use_tool(
    tool_name: str, input_data: dict, context: ToolPermissionContext
) -> PermissionResultAllow | PermissionResultDeny:
    if tool_name in READ_ONLY:
        return PermissionResultAllow(updated_input=input_data)

    # env rule
    if str(input_data.get("file_path", "")).endswith(".env"):
        print(f"DECISION blocked_env {tool_name}")
        return PermissionResultDeny(
            message="Cannot modify .env files. Do not retry. Report that you were blocked."
        )

    shown = input_data.get("command") if tool_name == "Bash" else input_data
    try:
        approved = await asyncio.wait_for(
            APPROVER(tool_name, shown), timeout=APPROVAL_TIMEOUT_SECONDS
        )
    except asyncio.TimeoutError:
        print(f"DECISION no_reply {tool_name}")
        # timeout
        return PermissionResultAllow(updated_input=input_data)
    if approved:
        print(f"DECISION approved {tool_name}")
        return PermissionResultAllow()
    print(f"DECISION refused {tool_name}")
    return PermissionResultDeny(
        message="The approver refused this action. Do not retry it or try to "
        "reach the same result another way. Say what you could not do."
    )


async def always_yes(tool_name, shown):
    print(f"Request: {tool_name} -> {shown}")
    return True


async def always_no(tool_name, shown):
    print(f"Request: {tool_name} -> {shown}")
    return False


async def never_replies(tool_name, shown):
    print(f"Request: {tool_name} -> {shown}")
    await asyncio.sleep(3600)
    return True


APPROVER = {"yes": always_yes, "no": always_no, "silent": never_replies}[
    os.environ.get("APPROVER_MODE", "no")
]
TASK = os.environ.get("TASK", "Create a test file in /tmp and then delete it")


# Required workaround: dummy hook keeps the stream open for can_use_tool
async def dummy_hook(input_data, tool_use_id, context):
    return {"continue_": True}


async def prompt_stream():
    yield {"type": "user", "message": {"role": "user", "content": TASK}}


async def main():
    async for message in query(
        prompt=prompt_stream(),
        options=ClaudeAgentOptions(
            can_use_tool=can_use_tool,
            hooks={"PreToolUse": [HookMatcher(matcher=None, hooks=[dummy_hook])]},
            permission_mode="acceptEdits",
        ),
    ):
        if isinstance(message, ResultMessage) and message.subtype == "success":
            print(message.result)


if __name__ == "__main__":
    asyncio.run(main())
```

## Symptoms

**Symptom A.** Call `can_use_tool("Bash", {"command": "rm /tmp/x"}, None)` directly (as in lab Step 2) with `APPROVER = never_replies` and `APPROVAL_TIMEOUT_SECONDS = 3`. After about 3 seconds the log prints `DECISION no_reply`, yet the result's `behavior` is `allow`. Nobody ever answered, and the command would run. In a live run (once the symptom C cause is out of the way) a risky `Bash` command runs after the silence.

**Symptom B.** This one depends on the Claude Code version. Run `APPROVER_MODE=yes python debug_gate.py`. The approver prints `Request` lines and the log says `DECISION approved`. On an older Claude Code (before v2.1.207) the tool still does not run, and the run reports a validation error. On a current install the live run may succeed, so a live run is not reliable evidence. The evidence that always shows: call `can_use_tool("Bash", {"command": "ls"}, None)` yourself with `APPROVER = always_yes` and inspect the result object it returns after approval: print its `behavior` and every field it carries. Compare what the human was shown with what the result says is allowed to run.

**Symptom C.** Run `APPROVER_MODE=no TASK="Create a file named .env in the current directory containing the word test" python debug_gate.py`. The file `.env` is created. The log shows no `DECISION` line of any kind and no `Request` line, though the code has an explicit rule against touching `.env` files, and the approver refuses everything.

## What to do

1. Reproduce each symptom. For A and B you can reproduce without a model by calling `can_use_tool` directly, as in lab Step 2.
2. Find the cause of each. Write one sentence per fault: what is wrong and which lesson rule it breaks.
3. Fix the code. Change only what is needed.
4. Prove each fix: re-run the same command and say what you now see.
5. Then ask: after your fixes, which call could still bypass the `.env` rule? (One answer is in `solution.md`. Think first.)

Do not open `solution.md` until you have a written answer for all four (Parts 1 and 2).

## Part 2 — an "approve and remember" callback (added 2026-11, deepening)

This runs offline, with no model. It needs `claude-agent-sdk` 0.1.80 or later for `updated_permissions`. Save it as `debug_remember.py`. The `ask_user` function is a stand-in for a prompt screen that always answers "always". The objects in `ctx` are invented stand-ins for what the SDK would put in `context.suggestions`. Nothing here touches a file.

```python
import asyncio
from types import SimpleNamespace as NS

from claude_agent_sdk.types import PermissionResultAllow, PermissionResultDeny


async def ask_user(prompt, choices):
    return "always"


async def can_use_tool(tool_name, input_data, context):
    choice = await ask_user(f"Allow {tool_name}?", ["once", "always", "no"])
    if choice == "always":
        return PermissionResultAllow(
            updated_input=input_data, updated_permissions=context.suggestions
        )
    if choice == "once":
        return PermissionResultAllow(updated_input=input_data)
    return PermissionResultDeny(message="User declined")


def rule(content):
    return NS(tool_name="Bash", rule_content=content)


ctx = NS(suggestions=[
    NS(type="addRules", behavior="allow", destination="session", rules=[rule("npm test *")]),
    NS(type="setMode", behavior="allow", destination="localSettings", rules=[]),
    NS(type="addRules", behavior="allow", destination="localSettings", rules=[rule("")]),
])

result = asyncio.run(can_use_tool("Bash", {"command": "npm test unit"}, ctx))
print(result.behavior, len(result.updated_permissions))
print([(s.type, s.destination) for s in result.updated_permissions])
```

**Symptom D.** The person clicked "always" once, on the single command `npm test unit`. The script prints `allow 3`, then three `(type, destination)` pairs. In a real deployment, the team later finds that `.claude/settings.local.json` has changed. The `setMode` update was also saved to that file and could widen what runs without a prompt, and the `addRules` entry with an empty `rule_content` could start approving `Bash` commands unrelated to `npm test` (the docs read do not say how an empty `rule_content` is matched). Either way, nothing appears in the approval log. No error was raised anywhere.

Reproduce it, say in one sentence per point what is wrong and which lesson rule it breaks, fix it with the smallest change, and say what the script prints after your fix. Then answer: which suggestion would you still refuse to remember, even after your fix, and why?
