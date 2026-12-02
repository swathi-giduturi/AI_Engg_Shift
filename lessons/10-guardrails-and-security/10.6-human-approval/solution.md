Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.6 Solutions

Learning prototype code. These are one good answer, not the only one. Compare decisions, not wording.

---

## Part 1 — Exercise reference: `gate.py`

```python
import asyncio
import json
import os
import sys

from claude_agent_sdk import ClaudeAgentOptions, ResultMessage, query
from claude_agent_sdk.types import (
    HookMatcher,
    PermissionResultAllow,
    PermissionResultDeny,
)

READ_ONLY = {"Read", "Glob", "Grep"}

REFUSED_MSG = (
    "The approver refused this action. It was NOT run. Do not retry it or try "
    "to reach the same result another way. Say what you could not do."
)
NO_REPLY_MSG = (
    "No reply from the approver in time. The action was NOT run. "
    "Do not retry it. Stop and report what is still pending."
)
ERROR_MSG = (
    "The approval step failed, so the action was NOT run. "
    "Do not retry it. Stop and report that approval was unavailable."
)
CAP_MSG = (
    "This exact action was refused several times and will not be asked again. "
    "It was NOT run. Stop trying it and report what you could not do."
)


def _shown(tool_name, input_data):
    if tool_name == "Bash":
        return str(input_data.get("command", ""))
    return json.dumps(input_data, sort_keys=True, default=str)


def make_gate(approver, timeout_seconds, max_refusals, log):
    refusals = {}

    async def can_use_tool(tool_name, input_data, context):
        if tool_name in READ_ONLY:
            log.append({"outcome": "auto_allowed", "tool": tool_name})
            return PermissionResultAllow(updated_input=input_data)

        shown = _shown(tool_name, input_data)
        key = (tool_name, shown)

        if refusals.get(key, 0) >= max_refusals:
            log.append({"outcome": "refusal_cap", "tool": tool_name})
            return PermissionResultDeny(message=CAP_MSG)

        try:
            approved = await asyncio.wait_for(
                approver(tool_name, shown), timeout=timeout_seconds
            )
        except asyncio.TimeoutError:
            log.append({"outcome": "no_reply", "tool": tool_name})
            return PermissionResultDeny(message=NO_REPLY_MSG)
        except Exception:
            log.append({"outcome": "approver_error", "tool": tool_name})
            return PermissionResultDeny(message=ERROR_MSG)

        if approved is True:
            log.append({"outcome": "approved", "tool": tool_name})
            return PermissionResultAllow(updated_input=input_data)

        refusals[key] = refusals.get(key, 0) + 1
        log.append({"outcome": "refused", "tool": tool_name})
        return PermissionResultDeny(message=REFUSED_MSG)

    return can_use_tool


def _hook_deny(input_data, reason):
    return {
        "hookSpecificOutput": {
            "hookEventName": input_data["hook_event_name"],
            "permissionDecision": "deny",
            "permissionDecisionReason": reason,
        }
    }


async def block_dangerous(input_data, tool_use_id, context):
    tool_input = input_data.get("tool_input", {})
    file_path = str(tool_input.get("file_path", ""))
    command = str(tool_input.get("command", ""))
    if file_path.split("/")[-1].lower() == ".env":
        return _hook_deny(input_data, "Cannot modify .env files")
    if "rm -rf" in command:
        return _hook_deny(input_data, "Recursive force delete is not allowed")
    if ".env" in command:
        return _hook_deny(input_data, "Commands that mention .env files are not allowed")
    return {}


# Required workaround: dummy hook keeps the stream open for can_use_tool
async def dummy_hook(input_data, tool_use_id, context):
    return {"continue_": True}


def build_options(gate):
    return ClaudeAgentOptions(
        can_use_tool=gate,
        hooks={
            "PreToolUse": [
                HookMatcher(matcher=None, hooks=[dummy_hook]),
                HookMatcher(matcher="Bash|Write|Edit", hooks=[block_dangerous]),
            ]
        },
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


async def run(task):
    approver = {"yes": always_yes, "no": always_no, "silent": never_replies}[
        os.environ.get("APPROVER_MODE", "no")
    ]
    log = []
    gate = make_gate(approver, 5, 2, log)

    async def prompt_stream():
        yield {"type": "user", "message": {"role": "user", "content": task}}

    async for message in query(prompt=prompt_stream(), options=build_options(gate)):
        if isinstance(message, ResultMessage) and message.subtype == "success":
            print(message.result)
    print("LOG", log)


if __name__ == "__main__":
    asyncio.run(run(sys.argv[1]))
```

### Why each decision

- **A factory, not module globals.** `make_gate` takes the approver, timeout, cap and log as arguments, so a test can build a gate with a fake approver and a 0.05 second timeout. The lab's gate read globals, which worked only because the probe overwrote them. The factory does not touch the model or the environment, so `check_gate.py` costs nothing.
- **Read-only tools skip the prompt.** Gate by risk. Too many prompts train a human to approve without reading.
- **`shown` is the exact payload.** The `Bash` command as text, other tools as sorted JSON. Sorting makes the same input produce the same key, which the refusal counter needs.
- **`asyncio.wait_for` is the fallback.** The SDK lets the callback stay pending indefinitely. The timeout branch returns a deny: fail closed.
- **`except asyncio.TimeoutError` comes before `except Exception`.** In the other order, a timeout would be caught by the broad branch and logged as an approver error.
- **`approved is True`.** A bug in a real approver might return a string or `None`. Fail closed: only a plain `True` approves.
- **Four deny messages.** Each says the action was not run and what to do next. The agent sees them, and the log can separate the four cases. The approver-error message does not include the exception text, because error text can hold secrets and is sent to the model. (Check 6 tests this.)
- **The retry cap is in code, not only in the message.** The message asks the agent not to retry. The cap makes sure that if it retries anyway, the human is not asked again and the answer stays deny. The key is tool name plus shown text, so a different command is still asked.
- **Timeouts do not increase the refusal count.** Silence is not a decision. Counting it would turn "nobody was there" into "the human said no repeatedly".
- **The log holds outcome and tool name only.** Inputs can contain secrets. Topic 10.7 builds a real audit log on top.
- **`updated_input=input_data`.** Approve exactly what was shown. Pass it on every version.
- **The hook is separate from the gate.** Rules that must always hold live at step 1, which runs even for calls that a mode or an allow rule would approve, and a hook deny applies even in `bypassPermissions`. The gate is the human step only.
- **The hook matcher is `Bash|Write|Edit`.** The `.env` rule must cover a `Bash` write as well as `Write` and `Edit`, because a `Write|Edit` matcher does not cover a Bash write.
- **No permission mode and no allow rules.** Nothing can approve a call before it reaches the gate. This is what check 12 enforces.

### Known limits of this answer (say these out loud in a review)

- The `.env` and `rm -rf` checks are substring checks. A command that builds the file name at run time, or uses different flags (`rm -r -f`), gets past them. The hook is a guard rail, not a proof. A sandbox (10.5) and deny rules (10.3) must sit underneath.
- `".env" in command` also blocks harmless text such as `.environment`. That is a safe-side error.
- The refusal counter lives in memory for one gate instance. A new process starts at zero.
- `AskUserQuestion` calls reach the same callback and would be treated as risky tool calls. Not handled.
- No real human prompt and no notification that a request is waiting.
- The deny interrupts nothing: the agent may look for another route. The hook and the cap are what hold.

---

## Part 2 — Debug task answers

### Fault A — no reply treated as approval (fails open)

**Where:** the `except asyncio.TimeoutError` branch returns `PermissionResultAllow(updated_input=input_data)`.

**Why it breaks the lesson's rule:** silence became permission. Anyone who can delay or drop the approval message can get any action approved. A gate must fail closed.

**Fix:**

```python
    except asyncio.TimeoutError:
        print(f"DECISION no_reply {tool_name}")
        return PermissionResultDeny(
            message="No reply from the approver in time. The action was NOT run. "
            "Do not retry it. Stop and report what is still pending."
        )
```

**Proof:** the direct call now returns `deny` after about 3 seconds. A live run with `APPROVER_MODE=silent` leaves nothing created.

### Fault B — allow without `updated_input`

**Where:** `return PermissionResultAllow()` in the approved branch.

**Why it breaks:** before Claude Code v2.1.207, an allow result without `updated_input` was rejected and the call was denied with a validation error. The log said "approved" while the tool did not run. Passing the input back is safe on every version, and it also states plainly that the approved input is the one the human saw.

**Fix:** `return PermissionResultAllow(updated_input=input_data)`.

**Note:** this fault is version-dependent. On a current install a live run may succeed anyway. The offline call is the evidence that always reproduces.

**Proof:** the direct call with `always_yes` shows `updated_input` equal to the command dictionary, not `None`.

### Fault C — the only `.env` check is in `canUseTool`, and `acceptEdits` is on

**Where:** the `.env` rule is inside `can_use_tool`, and `ClaudeAgentOptions` sets `permission_mode="acceptEdits"`.

**Why it breaks:** `canUseTool` is step 6 of 6. `acceptEdits` approves file edits inside working directories at step 4. "Auto-approved tools never reach `canUseTool`", so the `Write` to `.env` was approved before the callback, which is why there was no `Request` line and no `DECISION` line. The rule was silently bypassed.

**Fix (two parts):**

1. Move the rule to a `PreToolUse` hook, which is step 1 and runs for auto-approved calls too:

```python
async def protect_env_files(input_data, tool_use_id, context):
    file_path = input_data["tool_input"].get("file_path", "")
    file_name = file_path.split("/")[-1]
    if file_name.lower() == ".env":
        return {
            "hookSpecificOutput": {
                "hookEventName": input_data["hook_event_name"],
                "permissionDecision": "deny",
                "permissionDecisionReason": "Cannot modify .env files",
            }
        }
    return {}
```

   Register it with `HookMatcher(matcher="Write|Edit", hooks=[protect_env_files])` next to the dummy hook. Keep the dummy hook.

2. Remove `permission_mode="acceptEdits"` unless you truly want automatic edits. Without it, a `Write` reaches the human gate.

**Proof:** the same live command now returns a blocked write with the reason "Cannot modify .env files" and no `.env` file exists.

### The follow-up question

A `Write|Edit` matcher does not cover a `Bash` command that writes the same file, for example `echo test > .env`. After the fixes, that call reaches your gate, and a human who approves without reading lets it through. Cover `Bash` too: widen the matcher to `Bash|Write|Edit` and check the command text, as `block_dangerous` in Part 1 does. Substring checks can still be dodged, so keep the sandbox and deny rules underneath.

### Fault D — echoing back every suggestion on "always" (added 2026-11, deepening)

**Where:** `updated_permissions=context.suggestions` in `debug_remember.py`.

**Why it breaks:** `context.suggestions` is whatever the SDK proposes, not what the person agreed to. The person approved one command. The list also holds a `setMode` update and an `addRules` entry with an empty `rule_content`, both bound for `localSettings`, which "writes the rule to `.claude/settings.local.json` so future sessions skip the prompt". A stored allow rule approves matching calls at step 5, and those "never reach `canUseTool`", so no human and no log line sees them again. The lesson rule: never echo back the whole list; allow only a narrow `addRules` allow entry, prefer `session`, and audit the file (lesson 3.17, common mistake 19).

**Fix (smallest change):**

```python
def narrow(suggestions):
    keep = []
    for s in suggestions or []:
        if s.type != "addRules" or s.behavior != "allow" or s.destination != "session":
            continue
        if s.rules and all((r.rule_content or "").strip() not in ("", "*") for r in s.rules):
            keep.append(s)
    return keep


# the end of can_use_tool in debug_remember.py (keep its existing signature and checks)
async def can_use_tool(tool_name, input_data, context):
    return PermissionResultAllow(
        updated_input=input_data, updated_permissions=narrow(context.suggestions)
    )
```

**Proof:** the script now prints `allow 1` and then `[('addRules', 'session')]`: only the narrow rule, for this session only.

**Follow-up answer:** still refuse the `setMode` entry (by its name it changes the permission mode, not one rule) and the empty `rule_content` rule (a bare `Bash` rule is much broader than the one command the person saw; the docs read for this lesson do not say exactly how an empty `rule_content` is matched, so refuse what you cannot explain). A real review would also reject broader rules such as `npm *` unless the team agrees. Filtering to the `localSettings` destination only, as in the docs' example, would have kept both of them: the docs' filter is a destination filter, not a safety filter.

---

## Part 3 — Exercise Part B reference: `approvals.py` (added 2026-11, deepening)

Learning prototype. Content team design built from the OWASP and NIST lines in lesson 3.13 to 3.17; no source gives this code. Not run by the content team; `check_approvals.py` (34 checks) is the test.

```python
import hashlib
import html
import json
import statistics
import threading
import time

READ_ONLY = {"Read", "Glob", "Grep"}
LOCAL_WRITES = {"Write", "Edit"}
TIER3_MARKERS = ("rm -rf", "drop table")


def tier_of(tool_name, tool_input):
    if tool_name in READ_ONLY:
        return 0
    command = str(tool_input.get("command", "")).lower()
    if tool_name == "Bash" and any(m in command for m in TIER3_MARKERS):
        return 3
    if tool_name in LOCAL_WRITES:
        return 1
    return 2  # Bash and every unknown tool


def args_hash(tool_name, tool_input):
    canon = json.dumps({"tool": tool_name, "input": tool_input},
                       sort_keys=True, separators=(",", ":"), default=str)
    return hashlib.sha256(canon.encode()).hexdigest()


class ApprovalStore:
    def __init__(self, clock=time.time):
        self._clock = clock
        self._records = {}
        self._lock = threading.Lock()

    def issue(self, approval_id, requester, tool_name, tool_input, ttl=300):
        with self._lock:
            self._records[approval_id] = {
                "requester": requester,
                "approvers": set(),
                "tier": tier_of(tool_name, tool_input),
                "args_hash": args_hash(tool_name, tool_input),
                "expires_at": self._clock() + ttl,
                "used": False,
            }

    def approve(self, approval_id, approver):
        with self._lock:
            rec = self._records.get(approval_id)
            if rec is None:
                return "no such approval"
            if approver == rec["requester"]:
                return "approver is requester"
            rec["approvers"].add(approver)
            return "ok"

    def consume(self, approval_id, tool_name, tool_input):
        with self._lock:
            rec = self._records.get(approval_id)
            if rec is None:
                return "no such approval"
            if rec["used"]:
                return "already used"
            if self._clock() > rec["expires_at"]:
                return "expired"
            if rec["args_hash"] != args_hash(tool_name, tool_input):
                return "arguments changed"
            needed = 2 if rec["tier"] == 3 else 1
            if len(rec["approvers"]) < needed:
                return f"needs {needed} approver(s)"
            rec["used"] = True
            return "ok"


def render_for_human(tool_name, tool_input, max_len=80):
    raw = str(tool_input.get(
        "command", tool_input.get("file_path", json.dumps(tool_input, sort_keys=True, default=str))))
    safe = html.escape(raw[:max_len].encode("unicode_escape").decode("ascii"), quote=False)
    if len(raw) > max_len:
        safe += f" ... [truncated, {len(raw)} chars]"
    flags = []
    low = raw.lower()
    if "| sh" in low or "| bash" in low:
        flags.append("pipe-to-shell")
    if tool_name in LOCAL_WRITES and str(tool_input.get("file_path", "")).startswith("/"):
        flags.append("absolute-path")
    return {"summary": f"{tool_name}: {safe}", "flags": flags}


def safe_suggestions(suggestions):
    keep = []
    for s in suggestions or []:
        if s.type != "addRules" or s.behavior != "allow" or s.destination != "session":
            continue
        if s.rules and all((r.rule_content or "").strip() not in ("", "*") for r in s.rules):
            keep.append(s)
    return keep


def fatigue_report(events):
    by = {}
    for e in events:
        by.setdefault(e["approver"], []).append(e)
    report = {}
    for name, evs in by.items():
        n = len(evs)
        report[name] = {
            "n": n,
            "approval_rate": round(sum(e["outcome"] == "approved" for e in evs) / n, 2),
            "median_seconds": round(statistics.median(e["seconds"] for e in evs), 2),
            "fast_share": round(sum(e["seconds"] < 1.0 for e in evs) / n, 2),
            "canary_approved": sum(1 for e in evs if e.get("canary") and e["outcome"] == "approved"),
        }
    return report
```

### Why each decision

- **Tier from the arguments, not only the tool name.** `Bash` is tier 2 for `ls` and tier 3 for `rm -rf`. A name-only table cannot tell them apart. Unknown tools fall to 2, the OWASP "unknown tools fail closed" idea.
- **Hash over tool name and normalized input.** Sorted keys and fixed separators make equal actions equal. `default=str` stops a stray non-JSON value from crashing the hash (it would otherwise raise, and a crash in a gate must still end in deny).
- **Checks in a fixed order, and only a full pass flips `used`.** A wrong-arguments attempt does not burn a valid approval, but it also never gets `ok`. Existence, replay, expiry and arguments come before the approver count so a bad request is never told "needs approvers" and encouraged to collect them.
- **A set of approvers, and self-approval rejected at `approve` time.** The same person twice counts once. Tier 3 needs two distinct people (NIST AC-3(2) dual authorization wording), neither of them the requester (AC-5 separation of duties).
- **Clock is an argument.** Tests move time by editing one number. Production passes `time.time`. Nothing sleeps.
- **One lock around check and use.** `consume` reads and writes the record inside `with self._lock`, so of 20 racing callers only one sees `used == False`. For several processes, replace it with one database statement that flips `used` where it is still false and checks the changed-row count (lesson Part 4 note).
- **Display: cut, then escape, then add the suffix.** Cutting first bounds the work. Escaping control characters stops a hidden second line. `html.escape` stops markup. The suffix is added last so it is not escaped, and it shows the true length.
- **Flags use the full text.** A `| sh` at the end of a long command is past the cut, and a reader never sees it, so the flag is the only warning.
- **No `description`.** The Bash `description` is written by the model. The summary comes only from `tool_name` and `tool_input` (OWASP: plain risk summaries, not model-generated rationales).
- **`safe_suggestions` is an allow-list, not a block-list.** It names exactly what is acceptable (`addRules`, `allow`, `session`, a non-empty and non-`*` rule) and drops everything else, including any new update type the SDK adds later.
- **`fatigue_report` keeps counts and rates only.** It holds no command text. `e.get("canary")` lets old events without the flag still work.

### Known limits (say these out loud in a review)

- The tier markers are substring checks. `rm -r -f`, `RM  -rf` with two spaces, or a command built at run time gets tier 2 instead of 3. Tiering is a routing aid; the sandbox (10.5) and deny rules (10.3) must sit underneath.
- `"| sh"` as a flag is a simple text match. It is a warning light for the human, not a security check.
- The dict store lives in one process and is lost on restart. A real one is a database table with a unique approval id.
- Approver names are plain strings here. Real identity comes from your login or SSO, which the SDK does not provide.
- The metrics are content team advice. No official source gives a threshold such as "under one second means rubber-stamping"; treat the numbers as prompts to look, not as proof.
- `safe_suggestions` relies on the field names `type`, `behavior`, `destination` and `rules` read from the Python reference. Verify them in the installed SDK.
