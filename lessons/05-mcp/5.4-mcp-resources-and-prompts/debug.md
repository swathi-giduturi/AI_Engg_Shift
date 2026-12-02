Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `returns_server.py` and the outputs stated for it.

# 5.4 Debug task — the returns-desk server

A colleague wrote this MCP server for a shop's returns desk and says it is finished. It starts, it lists its resources and its prompt, and a quick look in the Inspector seems fine. It has **4 planted faults** (three original, and a fourth added 2026-11, deepening, about completions). The faults are the kind this topic teaches.

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none. You use the Inspector only. No model call, no API key, no environment variable.

**Before you start.** Work in a project where `mcp[cli]` is installed (the lab's project is fine).

All data is synthetic.

---

## The code

Save this as `returns_server.py`.

```python
"""Returns-desk MCP server. Learning prototype."""
from mcp.server import MCPServer
from mcp.server.mcpserver.prompts.base import AssistantMessage, Message, UserMessage
from mcp.types import (
    Completion,
    CompletionArgument,
    CompletionContext,
    PromptReference,
    ResourceTemplateReference,
)

mcp = MCPServer("Returns desk")

RETURNS = {  # synthetic data
    "R-501": {"item": "Kettle", "reason": "Arrived cracked", "status": "waiting"},
    "R-502": {"item": "Desk lamp", "reason": "Wrong colour", "status": "waiting"},
    "R-503": {"item": "Phone case", "reason": "Changed my mind", "status": "refunded"},
}


@mcp.resource("stats://returns", mime_type="application/json")
def returns_stats() -> dict[str, int]:
    """Live counts for the returns desk."""
    waiting = sum(1 for r in RETURNS.values() if r["status"] == "waiting")
    return {"waiting": waiting, "total": len(RETURNS)}


@mcp.resource("returns://{return_id}/detail")
def get_return_detail(return_id: str) -> str:
    """One return's item, reason and status."""
    record = RETURNS.get(return_id)
    if record is None:
        return ""
    if record["status"] == "waiting":
        record["status"] = "reviewed"
    return (
        f"Return {return_id}: {record['item']} ({record['reason']}). "
        f"Status: {record['status']}"
    )


@mcp.prompt()
def chase_return(return_id: str, days_waiting: str = "7") -> list[Message]:
    """Draft a reply to a customer whose return is late.

    return_id looks like R-501. days_waiting is a whole number of days, for example 7.
    """
    escalate_after = days_waiting * 2
    return [
        UserMessage(f"The customer has waited {days_waiting} days for return {return_id}."),
        UserMessage(
            "Draft a short apology and promise an update. "
            f"Say that we escalate after {escalate_after} days in total."
        ),
        AssistantMessage("Here is a draft reply:"),
    ]


def suggest_return_ids(prefix: str) -> list[str]:
    """Return IDs that start with what the user has typed so far."""
    return sorted(RETURNS)


@mcp.completion()
async def handle_completion(
    ref: PromptReference | ResourceTemplateReference,
    argument: CompletionArgument,
    context: CompletionContext | None,
) -> Completion | None:
    if isinstance(ref, ResourceTemplateReference) and argument.name == "return_id":
        return Completion(values=suggest_return_ids(argument.value))
    return None


if __name__ == "__main__":
    mcp.run(transport="stdio")
```

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "Our dashboard client reads `returns://R-999/detail`. There is no return R-999. We expected an error we could show to the user. We got a successful reply with nothing in it, and the dashboard showed a blank card as if the return existed."

**Symptom 2.** "On Monday morning the queue showed 2 returns waiting for review. A new starter spent ten minutes browsing the returns in the Inspector to learn the system. She approved nothing. After that the queue showed 0 waiting. Restarting the server brought the 2 back."

**Symptom 3.** "I picked the `chase_return` prompt for R-501 and left the days field alone. The draft told the customer that we escalate after 77 days. A colleague typed 10 days and got 1010."

**Symptom 4 (added 2026-11, deepening).** "In the return-ID box I typed `R-502` and the dropdown still offered all three IDs, `R-501`, `R-502` and `R-503`. It never narrows down, whatever I type. Typing `zzz` also offered all three."

---

## Reproduce the symptoms

Start the Inspector:

```bash
uv run mcp dev returns_server.py
```

Restart it before each scenario, so that the data is fresh.

| Scenario | Do this | With the code as given, you see |
|---|---|---|
| 1 | Read the template with `return_id` set to `R-999` | A successful result. The contents hold empty text. No error |
| 2 | Read `stats://returns`. Read the template for `R-501`, then for `R-502`. Read `stats://returns` again | `waiting` is 2 on the first read and 0 on the last |
| 3 | Get the prompt `chase_return` with `return_id` = `R-501` and the days field empty. Get it again with `days_waiting` = `10` | The second message says `77 days`, then `1010 days` |
| 4 (offline, no Inspector) | `uv run python -c "import returns_server as r; print(r.suggest_return_ids('R-502')); print(r.suggest_return_ids('zzz'))"` | `['R-501', 'R-502', 'R-503']` printed twice, one per line |

The content team could not run the Inspector. If scenario 1 shows something other than a successful empty result, write down what you see. The fault is still a fault.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the four faults in `returns_server.py`. Keep everything that works. One of the faults hides a real need of the returns desk. Keep the behaviour the desk needs; decide which building block should hold it.
3. Prove each fix by running the four scenarios again.

**When all four are fixed, you should see:**

| Scenario | Result |
|---|---|
| 1 | An error with code `-32602`. Reading `R-501` still returns its text |
| 2 | `waiting` is 2 on the first read and still 2 on the last. Browsing changes nothing |
| 3 | The second message says `14 days` with the field empty, and `20 days` with `10` |
| 4 | `suggest_return_ids('R-502')` gives `['R-502']` and `suggest_return_ids('zzz')` gives `[]`. An empty list is the right answer for no match |
| 3, extra | With `days_waiting` = `soon`, record what you observe; the expectation is an error and no messages. The SDK Prompts page does not cover a prompt function that raises, so do not assume a code |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. Answer in one sentence: after your fix, how does a return get marked as reviewed, and who decides when that happens?

Then compare your work with `solution.md`.
