Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_audit.py`, `repro_debug.py` and the outputs stated for them.

# 10.7 Debug task — the refund agent's audit log

A colleague wrote this audit log for a refund agent and says it is finished. It looks right, writes valid JSON lines and passes a quick look. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none. Standard library only. No API key, no SDK.

All data is synthetic. The "secret" and the "email" are made up.

---

## The code

Save as `buggy_audit.py`.

```python
"""Audit log for a refund agent. Learning prototype. Standard library only."""
import asyncio
import hashlib
import json
import time

AUDIT_PATH = "debug_audit.jsonl"
SECRET_KEYS = ("password", "token", "api_key", "authorization")
APPROVER_ID = "p_demo00000001"   # already a stand-in, not a real name
_prev_hash = "0" * 64


def fingerprint(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


def summarize(args: dict) -> dict:
    out = {}
    for key, value in args.items():
        if any(word in key.lower() for word in SECRET_KEYS):
            out[key] = "[REDACTED]"
        else:
            out[key] = str(value)[:200]
    return out


def write_event(event: str, **fields) -> None:
    global _prev_hash
    ts = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    record = {"ts": ts, "event": event, **fields, "prev": _prev_hash}
    line = json.dumps(record, sort_keys=True)
    with open(AUDIT_PATH, "a", encoding="utf-8") as f:
        f.write(line + "\n")
    _prev_hash = fingerprint(line)


def log_request(tool_name: str, tool_input: dict, tool_use_id: str) -> None:
    write_event("tool_requested", tool_use_id=tool_use_id, tool_name=tool_name,
                args_summary=summarize(tool_input))


async def decide(approver, tool_name: str, tool_input: dict, tool_use_id: str,
                 timeout: float = 1.0) -> str:
    try:
        approved = await asyncio.wait_for(approver(tool_name, tool_input), timeout=timeout)
        event = "approval_granted" if approved else "approval_refused"
    except asyncio.TimeoutError:
        event = "approval_timeout"
    try:
        write_event(event, tool_use_id=tool_use_id, tool_name=tool_name,
                    approver=APPROVER_ID)
    except OSError:
        pass
    return "allow" if event == "approval_granted" else "deny"
```

Save as `repro_debug.py`. It is a driver with a scripted approver. It does not contain the answers.

```python
import asyncio
import os
import sys

import buggy_audit as b

FAKE_TOKEN = "sk-FAKE1234567890"
FAKE_EMAIL = "jo.fake@example.test"


async def yes(tool, shown):
    return True


async def silent(tool, shown):
    await asyncio.sleep(5)
    return True


def reset():
    b.AUDIT_PATH = "debug_audit.jsonl"
    b._prev_hash = "0" * 64
    if os.path.exists(b.AUDIT_PATH):
        os.remove(b.AUDIT_PATH)


scenario = sys.argv[1]
reset()

if scenario == "1":
    b.log_request("refund_order",
                  {"order_id": "A100", "auth": FAKE_TOKEN,
                   "note": f"customer {FAKE_EMAIL} is upset"}, "toolu_1")
    raw = open(b.AUDIT_PATH, encoding="utf-8").read()
    print("fake token in file:", FAKE_TOKEN in raw)
    print("fake email in file:", FAKE_EMAIL in raw)
elif scenario == "2":
    print("decision:", asyncio.run(b.decide(silent, "refund_order", {"order_id": "A100"},
                                            "toolu_2", timeout=0.2)))
    print(open(b.AUDIT_PATH, encoding="utf-8").read())
elif scenario == "3":
    b.log_request("refund_order", {"order_id": "A100"}, "toolu_3")
    b.AUDIT_PATH = "/nonexistent_dir_for_debug/audit.jsonl"   # the disk "fails" here
    verdict = asyncio.run(b.decide(yes, "refund_order", {"order_id": "A100"}, "toolu_3"))
    print("decision:", verdict)
    print("the refund would run:", verdict == "allow")
else:
    raise SystemExit("Usage: python repro_debug.py 1|2|3")
```

Run each scenario with `python repro_debug.py 1`, `2` and `3`.

---

## The symptoms

**Symptom 1.** After a test run, a reviewer searches the audit file for the planted fake token and the planted fake email. Scenario 1 prints `fake token in file: True` and `fake email in file: True`. Yet the colleague points out that the code does have a list of secret key names and a redaction step.

**Symptom 2.** Scenario 2: the approver never replied, nobody decided. The decision record in the printed file still names an approver. A compliance reviewer reads it as "a person made this call".

**Symptom 3.** Scenario 3: the audit write fails after the request was logged (think of a disk that fills up). The scenario prints `decision: allow` and `the refund would run: True`. The action is approved and runs, and the file holds no record of the approval.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `buggy_audit.py`. Change as little as you can. Do not rewrite `write_event` or `decide` from scratch.
3. Prove each fix by running the three scenarios again.

**When all three are fixed, you should see:**

| Scenario | Output |
|---|---|
| 1 | `fake token in file: False` and `fake email in file: False` |
| 2 | `decision: deny`, and a record for `approval_timeout` that names no person |
| 3 | `decision: deny` and `the refund would run: False` |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. Fixing a fault must not break the other behaviour. After your fixes, run scenario 2 with the approver `yes` (change `silent` to `yes` and the timeout to `1.0` for one run) and check that an approved call still gives `allow` and still names the approver stand-in.

Then compare your work with `solution.md`.
