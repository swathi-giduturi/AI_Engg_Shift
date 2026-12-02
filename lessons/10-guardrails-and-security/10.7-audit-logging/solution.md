Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.7 Worked reference answers

Compare decisions, not wording. Your code can differ and still be right if it meets the rubric.

---

# Part 1 — Exercise: `audit_trail.py` and `demo.py`

## `audit_trail.py` (learning prototype)

```python
"""Audit trail for a records agent. Learning prototype. Standard library only."""
import asyncio
import hashlib
import json
import re
import time
import uuid

APP = "records-agent/0.1"
GENESIS = "0" * 64
SECRET_KEYS = ("password", "token", "api_key", "authorization", "secret")
SAFE_FIELDS = {
    "records_lookup": ("record_id",),
    "records_update": ("record_id", "field"),
}
VALUE_PATTERNS = (
    re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"),   # an email address
    re.compile(r"sk-[A-Za-z0-9]{8,}"),         # a key-shaped string
)
MAX_SAFE_CHARS = 100
DENY_TEXT = {
    "approval_refused": "The approver refused this action. Do not retry it.",
    "approval_timeout": "No reply from the approver in time. Do not retry it.",
}


def fingerprint(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


def pseudonym(person_id: str) -> str:
    return "p_" + fingerprint(person_id)[:12]


def looks_sensitive(text: str) -> bool:
    return any(p.search(text) for p in VALUE_PATTERNS)


def summarize(tool_name: str, args: dict) -> dict:
    safe = SAFE_FIELDS.get(tool_name, ())          # unknown tool: nothing is safe
    out = {}
    for key, value in args.items():
        text = str(value)
        if any(word in key.lower() for word in SECRET_KEYS):
            out[key] = "[REDACTED]"
        elif key in safe:
            out[key] = "[REDACTED]" if looks_sensitive(text) else text[:MAX_SAFE_CHARS]
        else:
            out[key] = {"len": len(text), "sha256": fingerprint(text)[:12]}
    return out


class AuditLog:
    def __init__(self, path: str, actor: str = "records-agent"):
        self.path = path
        self.actor = actor
        self.run_id = str(uuid.uuid4())
        self.prev = GENESIS
        try:
            last = None
            with open(path, encoding="utf-8") as f:
                for raw in f:
                    if raw.strip():
                        last = raw.rstrip("\n")
            if last is not None:
                self.prev = fingerprint(last)      # continue the chain
        except FileNotFoundError:
            pass                                    # new file: start at GENESIS

    def write(self, event: str, **fields) -> None:
        ts = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        record = {"ts": ts, "app": APP, "run_id": self.run_id, "actor": self.actor,
                  "event": event, **fields, "prev": self.prev}
        line = json.dumps(record, sort_keys=True)
        with open(self.path, "a", encoding="utf-8") as f:
            f.write(line + "\n")
        self.prev = fingerprint(line)               # only after the write worked


def log_request(audit, tool_name, tool_input, tool_use_id):
    audit.write("tool_requested", tool_use_id=tool_use_id, tool_name=tool_name,
                args_summary=summarize(tool_name, tool_input))


def log_result(audit, tool_name, tool_use_id, result_text, failed=False):
    audit.write("tool_error" if failed else "tool_result",
                tool_use_id=tool_use_id, tool_name=tool_name,
                outcome="fail" if failed else "returned",
                result_chars=len(result_text))


async def decide(audit, approver, approver_id, tool_name, tool_input, tool_use_id, timeout):
    try:
        approved = await asyncio.wait_for(approver(tool_name, tool_input), timeout=timeout)
        event = "approval_granted" if approved else "approval_refused"
        who = pseudonym(approver_id)
    except asyncio.TimeoutError:
        event, who = "approval_timeout", "none"
    try:
        audit.write(event, tool_use_id=tool_use_id, tool_name=tool_name, approver=who)
    except OSError:
        return "deny", "Audit log unavailable. The action was NOT run. Stop and report."
    if event == "approval_granted":
        return "allow", ""
    return "deny", DENY_TEXT[event]


def verify(path: str) -> str:
    prev = GENESIS
    with open(path, encoding="utf-8") as f:
        for number, raw in enumerate(f, start=1):
            line = raw.rstrip("\n")
            try:
                stored = json.loads(line)["prev"]
            except (ValueError, KeyError, TypeError):
                return f"chain broken at line {number}"
            if stored != prev:
                return f"chain broken at line {number}"
            prev = fingerprint(line)
    return "ok"


def trace(path: str, tool_use_id: str) -> list:
    out = []
    with open(path, encoding="utf-8") as f:
        for raw in f:
            record = json.loads(raw)
            if record.get("tool_use_id") == tool_use_id:
                out.append(record)
    return out
```

## `demo.py` (learning prototype)

```python
import asyncio
import os

import audit_trail as at

PATH = "demo_audit.jsonl"
RECORDS = {"R-1001": {"status": "open"}, "R-1002": {"status": "open"}}   # synthetic


def run_tool(name, tool_input):
    if name == "records_lookup":
        return str(RECORDS[tool_input["record_id"]])
    if name == "records_update":
        RECORDS[tool_input["record_id"]][tool_input["field"]] = tool_input["value"]
        return "updated"
    raise ValueError(f"Unknown tool: {name}")


async def yes(tool, shown):
    return True


async def no(tool, shown):
    return False


async def silent(tool, shown):
    await asyncio.sleep(10)
    return True


UPDATE = {"record_id": "R-1001", "field": "status", "value": "closed",
          "note": "asked by jo.fake@example.test", "token": "sk-FAKE1234567890"}
CALLS = [
    ("toolu_1", "records_lookup", {"record_id": "R-1001"}, None),
    ("toolu_2", "records_update", UPDATE, yes),
    ("toolu_3", "records_update", UPDATE, no),
    ("toolu_4", "records_update", UPDATE, silent),
]


async def process(audit, tool_use_id, name, tool_input, approver):
    try:
        at.log_request(audit, name, tool_input, tool_use_id)
    except OSError:
        print(f"{tool_use_id}: blocked, audit log unavailable")
        return
    if approver is not None:
        verdict, message = await at.decide(audit, approver, "reviewer-1", name,
                                           tool_input, tool_use_id, timeout=0.3)
        if verdict == "deny":
            print(f"{tool_use_id}: not run ({message})")
            return
    try:
        text = run_tool(name, tool_input)
        at.log_result(audit, name, tool_use_id, text)
    except Exception as exc:
        at.log_result(audit, name, tool_use_id, str(exc), failed=True)


async def main():
    if os.path.exists(PATH):
        os.remove(PATH)
    audit = at.AuditLog(PATH)
    for call in CALLS:
        await process(audit, *call)
    for tool_use_id, *_ in CALLS:
        events = " -> ".join(r["event"] for r in at.trace(PATH, tool_use_id))
        print(f"{tool_use_id}: {events}")
    print("verify:", at.verify(PATH))

asyncio.run(main())
```

## Reasoning for each decision

- **Allow-list per tool, not one global list.** `record_id` is safe to read on `records_lookup`, but a new tool added later should show nothing until someone decides. `SAFE_FIELDS.get(tool_name, ())` makes an unknown tool fail safe. A global list would silently expose a same-named field on a tool nobody reviewed.
- **Three layers in a fixed order.** Key scrubber first (a field named `token` is hidden even if someone put it on a list by mistake), allow-list second, value scan only on readable fields. The scan runs on the full text before the cut to 100 characters, because cutting first could slice a pattern in half and let part of an email through.
- **The scan is still a net with holes.** It catches two shapes. The real protection is that almost nothing is readable. State this when you explain the design.
- **Hash, not store, for the rest.** `len` and `sha256` let an auditor test a claim ("was the note X?") without the log holding X. Short or guessable values can be guessed back from their hash; that limit is why the readable set stays tiny.
- **Resume the chain in `__init__`.** The lab showed that a restart writes `prev` as zeros and the verifier fails at the new run's first line. Reading the last non-empty line once, and hashing that exact text, fixes it. `FileNotFoundError` means a new file and starts at `GENESIS`.
- **Advance `self.prev` after the write.** If the write raises, the chain state is unchanged, so a later successful write still links to the last line that really exists. Moving it before the write would leave a gap that `verify` reports as tampering.
- **Write errors reach the caller.** `write` does not catch `OSError`. `log_request` raising means the caller never runs the tool: the hand-written equivalent of `on_failure="block"`.
- **`decide` writes before it returns.** A crash between "allowed" and "written" would leave an approved action with no record. The `try` around `wait_for` holds only the approval wait; the write has its own `try` so a full disk is not mistaken for a timeout.
- **Timeout: approver `none`, different message.** Nobody decided, so naming a person would be false. Different event names and messages let both the agent and the auditor tell refusal from silence.
- **Results as sizes.** `log_result` takes the text only to measure it. Results and error text can hold personal data or secrets (the demo's failing tool message could contain anything).
- **One physical line per record.** `json.dumps` escapes line breaks, so a value like `x\n{"event": ...}` cannot forge a second record (check 4).
- **`demo.py` skips the tool on every deny and on a failed request write.** The order is request, approval, tool, result. A refused or timed-out call ends with no result record, which is how an auditor reads "did not run".

**Known limits to say out loud:** deleting the last lines is not detected; anyone who can rewrite the whole file can recompute the chain; two `AuditLog` instances on one file fork the chain; the approver ID passed to `decide` must come from an authenticated source in a real system; there is no retention.

---

# Part 2 — Debug task: `buggy_audit.py`

## Fault 1 — a deny-list only (lesson mistake 2, also mistake 1)

**Where:** `summarize`. Its `else` branch stores `str(value)[:200]` for every key not matching `SECRET_KEYS`.

**Cause:** the key `auth` does not contain any of the listed words (`"authorization"` is not a substring of `"auth"`), so the token passes through readable. The `note` value goes through the same branch, so the email leaks too. A deny-list catches only the names its author thought of.

**Fix:** hide by default, allow-list the few readable fields.

```python
SAFE_FIELDS = ("order_id",)

def summarize(args: dict) -> dict:
    out = {}
    for key, value in args.items():
        text = str(value)
        if any(word in key.lower() for word in SECRET_KEYS):
            out[key] = "[REDACTED]"
        elif key in SAFE_FIELDS:
            out[key] = text[:200]
        else:
            out[key] = {"len": len(text), "sha256": fingerprint(text)[:12]}
    return out
```

**Why this and not "add `auth` to the list":** adding the one name you just saw fixes today's leak and leaves the next unlisted name (`pwd`, `bearer`) open. Proof: scenario 1 prints `False` for both strings. The email was hidden too, with no email-specific code, because `note` is not on the allow-list.

## Fault 2 — the approver recorded on a timeout (lesson mistake 8)

**Where:** `decide`. The decision write always passes `approver=APPROVER_ID`, in the timeout branch as well.

**Fix:** decide who the approver is in each branch.

```python
    try:
        approved = await asyncio.wait_for(approver(tool_name, tool_input), timeout=timeout)
        event = "approval_granted" if approved else "approval_refused"
        who = APPROVER_ID
    except asyncio.TimeoutError:
        event, who = "approval_timeout", "none"
    try:
        write_event(event, tool_use_id=tool_use_id, tool_name=tool_name, approver=who)
```

**Why:** nobody decided on a timeout. A record that names a person says a person did. Scenario 2 now prints `decision: deny` and a record with `"approver": "none"`. Granted and refused still name the stand-in.

## Fault 3 — the audit write fails open (lesson mistake 4)

**Where:** `decide`. `except OSError: pass` swallows the failure, and the function goes on to return `"allow"`.

**Fix:** a failed write is a deny.

```python
    try:
        write_event(event, tool_use_id=tool_use_id, tool_name=tool_name, approver=who)
    except OSError:
        return "deny"
```

**Why:** if the decision cannot be recorded, the action must not run: no record, no action. This is the hand-written version of what `on_failure="block"` does for a hook. Scenario 3 now prints `decision: deny` and `the refund would run: False`.

## Check that the fixes did not break anything

With `yes` and a timeout of `1.0`, scenario 2 returns `allow` and the record has `approval_granted` with `approver` set to the stand-in. Refusal still returns `deny` with the stand-in.

**Mapping:** fault 1 = mistake 2 (and 1), fault 2 = mistake 8, fault 3 = mistake 4. The deny message for fault 3 does not appear in `decide`'s return in this version (it returns a plain string). A production gate would return a message saying the action was not run.
