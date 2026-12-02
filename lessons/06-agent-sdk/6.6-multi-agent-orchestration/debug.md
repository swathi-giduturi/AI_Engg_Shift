Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_lead.py`, `repro.py` and the outputs stated for them.

# 6.6 Debug task — the support-desk lead

A colleague wrote this lead-and-workers program and says it is finished. It looks right. It has **4 planted faults** (the fourth was added 2026-11, deepening). Each one matches a common mistake from `lesson.md` section 8.

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none for the offline route below. The optional real run at the end costs a small amount and is capped at 1.0 US dollar. You do not need an API key for the offline route.

**Before you start.** Activate the lab's virtual environment. `buggy_lead.py` imports `claude_agent_sdk` at the top, so the package must be installed even for the offline route.

All data is synthetic. The code uses the `tickets/` and `policies/` folders made in lab step 1.

---

## The code

Save this as `buggy_lead.py`.

```python
"""Support-desk lead with two workers. Learning prototype."""
import asyncio
import json
import os

from claude_agent_sdk import (
    query, ClaudeAgentOptions, AgentDefinition, ResultMessage, ToolUseBlock,
)

CONTRACT = """Reply with ONLY one JSON object and no other text:
{"status": "ok" or "failed", "findings": [strings], "error": null or a string}
If you cannot do the task, set status to "failed" and explain in error.
Never guess. Stay inside the folder you were given."""

WORKERS = {
    "ticket-reader": AgentDefinition(
        description="Reads support ticket files. Use to list the customer problems in a folder of tickets.",
        prompt="You read support tickets. List each customer problem in one line.\n" + CONTRACT,
        tools=["Read", "Grep", "Glob"],
        model="haiku",
        maxTurns=8,
    ),
    "policy-finder": AgentDefinition(
        description="Reads policy files. Use to find the policy rules in a folder of policies.",
        prompt="You read policy documents. List each rule in one line.\n" + CONTRACT,
        model="sonnet",
        max_turns=8,
    ),
}

LEAD_TASK = """You are the lead. Do not read the files yourself.
1. Use the ticket-reader agent on the folder ./tickets.
2. Use the policy-finder agent on the folder ./policies.
Start both agents at the same time and wait for both reports.
In each brief give: the objective, the folder path, the output format, and what is out of scope.
If an agent fails or reports status "failed", do not retry it and do not do its work.
Reply with ONLY this JSON, keeping each report word for word:
{"ticket-reader": <its report>, "policy-finder": <its report>}"""


# Tracing settings, used only when TRACE_RUNS=1 is set in the shell (added 2026-11, deepening).
# The collector address is a placeholder for a collector you run yourself.
OTEL_ENV = {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
    "CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1",
    "OTEL_TRACES_EXPORTER": "console",
    "OTEL_METRICS_EXPORTER": "otlp",
    "OTEL_LOGS_EXPORTER": "otlp",
    "OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",
    "OTEL_EXPORTER_OTLP_ENDPOINT": "http://localhost:4318",
}


def build_options():
    env = {"CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH": "1",
           "CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS": "5"}
    if os.environ.get("TRACE_RUNS") == "1":
        env.update(OTEL_ENV)
    return ClaudeAgentOptions(
        allowed_tools=["Read", "Grep", "Glob", "Agent"],
        agents=WORKERS,
        env=env,
        max_budget_usd=1.0,
    )


async def main():
    final = None
    try:
        async for message in query(prompt=LEAD_TASK, options=build_options()):
            if hasattr(message, "content") and message.content:
                for block in message.content:
                    if isinstance(block, ToolUseBlock) and block.name in ("Task", "Agent"):
                        print(f"Handoff to: {block.input.get('subagent_type')}")
            if isinstance(message, ResultMessage):
                final = message
                print(f"{message.subtype}: ${message.total_cost_usd}, turns={message.num_turns}")
    except Exception as error:
        print(f"Session ended with an error: {error}")
    return final


def check_report(final):
    if final is None or final.is_error or not final.result:
        return {"ok": False, "reason": "the lead did not finish"}
    try:
        report = json.loads(final.result)
    except json.JSONDecodeError:
        return {"ok": False, "reason": "the lead's reply is not JSON"}
    failed = []
    for name in WORKERS:
        part = report.get(name) if isinstance(report, dict) else None
        if not isinstance(part, dict):
            failed.append(name)
    return {"ok": not failed, "failed_workers": failed, "report": report}


if __name__ == "__main__":
    print(check_report(asyncio.run(main())))
```

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "I run the script and it dies straight away with a Python traceback. The last line is a `TypeError`, and it mentions an unexpected keyword argument. Nothing is printed before it."

**Symptom 2 (rewritten 2026-12, to match the docs).** "The handoffs work and both workers run. But the policy-finder is supposed to be read-only. `python repro.py 2` prints `policy-finder: tools = None`, while the ticket-reader prints a short list. In one real run the policy-finder tried to write a file, and the attempt was denied (it showed up in the run's denied-permission records, nothing was created). Our reviewer says the worker had been given every tool, and asks what would happen if we ran the lead in a more permissive mode."

**Symptom 3.** "One of the two workers could not find its folder and said so in its report. But the program printed `ok: True` and an empty `failed_workers` list. A person trusted that and told the team the check was complete."

**Symptom 4 (added 2026-11, deepening).** "We set `TRACE_RUNS=1` to see the worker tree in our trace viewer. The run then misbehaves: the program's view of the message stream is broken or garbled, and nothing shows up in the viewer for the traces. No error is printed anywhere. With `TRACE_RUNS` unset, everything runs as before."

---

## Reproduce the symptoms offline (free)

Save this as `repro.py`, in the same folder as `buggy_lead.py`.

```python
"""Reproduces the symptoms without any API call. No cost."""
import json
import sys
from types import SimpleNamespace

import os

scenario = sys.argv[1] if len(sys.argv) > 1 else ""
if scenario == "4":
    os.environ["TRACE_RUNS"] = "1"  # simulate the shell setting; no real run happens

import buggy_lead  # symptom 1 shows up here, as soon as the file is loaded

if scenario == "2":
    for name, worker in buggy_lead.WORKERS.items():
        print(f"{name}: tools =", worker.tools)
elif scenario == "3":
    canned_reply = {
        "ticket-reader": {"status": "ok", "findings": ["Customer A cannot log in"], "error": None},
        "policy-finder": {"status": "failed", "findings": [], "error": "folder ./policies not found"},
    }
    final = SimpleNamespace(is_error=False, result=json.dumps(canned_reply))
    print(buggy_lead.check_report(final))
elif scenario == "4":
    env = buggy_lead.build_options().env
    print({k: v for k, v in env.items() if k.endswith("_EXPORTER")})
else:
    raise SystemExit("Usage: python repro.py 2|3|4")
```

Run each scenario:

```bash
python repro.py 2
python repro.py 3
python repro.py 4
```

**With the code as given**, all scenarios die at the `import` line with the `TypeError` from symptom 1. Fix symptom 1 first, then the others can run.

After symptom 1 is fixed, the code as given prints:

| Scenario | Output |
|---|---|
| 2 | `ticket-reader: tools = ['Read', 'Grep', 'Glob']` then `policy-finder: tools = None` |
| 3 | `{'ok': True, 'failed_workers': [], 'report': {...}}` |
| 4 | `{'OTEL_TRACES_EXPORTER': 'console', 'OTEL_METRICS_EXPORTER': 'otlp', 'OTEL_LOGS_EXPORTER': 'otlp'}` |

Scenarios 2 and 4 show only what the program passes. Whether those values are right is for you to decide from the lesson. (If your SDK version stores an unset `tools` differently, for example as an empty value, read the output as "no tools field was set".)

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the four faults in `buggy_lead.py`. Change as little as you can. Do not rewrite the workers or the lead's task.
3. Prove each fix by running the scenarios again.

**When all four are fixed, you should see:**

| Scenario | Output |
|---|---|
| Import | No `TypeError` |
| 2 | Both workers show a read-only `tools` list |
| 3 | `{'ok': False, 'failed_workers': ['policy-finder'], 'report': {...}}` |
| 4 | No exporter set to `console` |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

**Optional, small cost, capped at 1.0 US dollar:** after fixing, run the real thing once.

```bash
python buggy_lead.py
```

You should see two `Handoff to:` lines, a cost line, and `ok: True` when both folders exist. Move `policies/` away and run again to see `ok: False` with `policy-finder` named. Move it back afterwards.

Then compare your work with `solution.md`.
