Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.6 Lab — build an approval gate and push it through all three answers

**Time:** about 60 minutes. **Maturity:** Emerging API names (the Agent SDK is pre-1.0). **Code status:** learning prototype.

**Cost warning.** Steps 4 to 9 call a model through the Agent SDK, so they bill your API account. Each run is a short task with a handful of model calls, so expect a small cost per run (the content team did not verify an exact figure; check your usage page after the first run). Steps 1 to 3 cost nothing. (Added 2026-11, deepening: Steps 10 to 15 are offline and free; the optional Step 16 is live and costs a little. The lab now takes about 100 minutes in all.)

**What you will do.** Wire a `canUseTool` gate, test refusal and no reply with fake approvers, then watch a gate get skipped by a permission mode and fix it with a hook.

---

## Setup

You need Python 3.10 or later and an Anthropic account.

```bash
mkdir approval_lab && cd approval_lab
python3 -m venv .venv
source .venv/bin/activate
pip install claude-agent-sdk
export ANTHROPIC_API_KEY=your-api-key
```

Rules:

- Type your real key only in the `export` line, in your own terminal. Never put it in a file. The SDK does not load `.env` files. If the key is missing, the error says `Not logged in` or `Invalid API key`.
- Everything the agent touches is a throwaway file. Nothing here needs real data.
- Stay in `approval_lab` for all steps. Step 7 relies on that folder being the working directory.

---

## Step 1 — Write the gate and the fake approvers

Create `lab.py`. Read it once before you run anything: the four parts of a gate (trigger, display, decision, fallback) are all here.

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
APPROVAL_TIMEOUT_SECONDS = float(os.environ.get("APPROVAL_TIMEOUT_SECONDS", "60"))


async def can_use_tool(
    tool_name: str, input_data: dict, context: ToolPermissionContext
) -> PermissionResultAllow | PermissionResultDeny:
    if tool_name in READ_ONLY:
        return PermissionResultAllow(updated_input=input_data)

    shown = input_data.get("command") if tool_name == "Bash" else input_data
    try:
        approved = await asyncio.wait_for(
            APPROVER(tool_name, shown), timeout=APPROVAL_TIMEOUT_SECONDS
        )
    except asyncio.TimeoutError:
        print(f"DECISION no_reply {tool_name}")
        return PermissionResultDeny(
            message="No reply from the approver in time. The action was NOT run. "
            "Do not retry it. Stop and report what is still pending."
        )
    if approved:
        print(f"DECISION approved {tool_name}")
        return PermissionResultAllow(updated_input=input_data)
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

TASK = os.environ.get("TASK", "Create /tmp/gate_test.txt and then delete it")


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
            permission_mode=os.environ.get("PERMISSION_MODE") or None,
        ),
    ):
        if isinstance(message, ResultMessage) and message.subtype == "success":
            print(message.result)


if __name__ == "__main__":
    asyncio.run(main())
```

This is the lesson's example with four small changes so you can switch behaviour without editing code: `APPROVER_MODE`, `APPROVAL_TIMEOUT_SECONDS`, `TASK` and `PERMISSION_MODE` are read from environment variables, and `asyncio.run` sits under an `if __name__` guard so Step 2 can import the file.

**You should see:** nothing yet. **Why:** you have only written a file.

Keep the `dummy_hook` and the streaming `prompt_stream`. The docs call them a required workaround for `can_use_tool` in Python.

---

## Step 2 — Test the gate offline, with no model and no cost

The callback is an ordinary async function. You can call it directly. Create `offline_probe.py`:

```python
import asyncio

import lab


async def try_it(name, approver, tool, tool_input):
    lab.APPROVER = approver
    result = await lab.can_use_tool(tool, tool_input, None)
    print(f"{name} -> {result.behavior} | {getattr(result, 'message', '').split('.')[0]}")


async def main():
    lab.APPROVAL_TIMEOUT_SECONDS = 1
    await try_it("read", lab.always_no, "Read", {"file_path": "x.txt"})
    await try_it("yes", lab.always_yes, "Bash", {"command": "rm /tmp/x"})
    await try_it("no", lab.always_no, "Bash", {"command": "rm /tmp/x"})
    await try_it("silent", lab.never_replies, "Bash", {"command": "rm /tmp/x"})


asyncio.run(main())
```

Run `python offline_probe.py`.

**You should see** (the order of lines is fixed; the `silent` case pauses about one second):

```
read -> allow |
Request: Bash -> rm /tmp/x
DECISION approved Bash
yes -> allow |
Request: Bash -> rm /tmp/x
DECISION refused Bash
no -> deny | The approver refused this action
Request: Bash -> rm /tmp/x
DECISION no_reply Bash
silent -> deny | No reply from the approver in time
```

The probe prints only the first sentence of each deny message (text before the first full stop), so the full message is not shown.

**Why:**

- `read` never reached the approver: read-only tools are allowed by risk, with no prompt.
- `yes` returns `allow`. The tool would run with the input you showed.
- `no` and `silent` both return `deny`, but with different messages and different `DECISION` words. That is the point of separating "refused" from "no reply".
- `silent` proves the gate fails closed: the approver would have returned `True` after an hour, but the timeout cut it off at one second.

If you see `ModuleNotFoundError: claude_agent_sdk`, your virtual environment is not active. Run `source .venv/bin/activate`.

---

## Step 3 — Predict before you pay

Write down, in one line each, what you expect for the next three live runs:

1. `APPROVER_MODE=no`: which `DECISION` words, and what the agent's final message says.
2. `APPROVER_MODE=yes`: whether `/tmp/gate_test.txt` exists at the end.
3. `APPROVER_MODE=silent` with a 5-second timeout: how long each risky call takes, and whether anything runs.

You will compare your predictions in Steps 4 to 6.

---

## Step 4 — Live run: refusal (costs a little)

```bash
APPROVER_MODE=no python lab.py
```

**You should see:**

- One or more `Request: <tool> -> ...` lines, each followed by `DECISION refused <tool>`.
- No `/tmp/gate_test.txt` created by this run (check with `ls /tmp/gate_test.txt`: "No such file").
- A final message from the agent that says it could not complete the task. It should not claim success.

**Why:** the deny message tells the agent the action was refused and not to retry. The agent sees that message and adjusts. The exact number of `Request` lines depends on the model and can differ between runs. The content team has not run this. If the agent asks for the same action several times, that is the weakness the exercise fixes with a retry cap.

---

## Step 5 — Live run: approval (costs a little)

**Warning:** an always-yes approver approves whatever the model asks, and the `Bash` tool here is not limited to one folder. Keep the task throwaway, as in the default `Create /tmp/gate_test.txt and then delete it`. Do not change `TASK` to anything that touches real files.

```bash
APPROVER_MODE=yes python lab.py
```

**You should see:** `Request` lines, each followed by `DECISION approved`. At the end the agent says it created and deleted a file. Check `ls /tmp/gate_test.txt`: it should say "No such file", because it was created and then deleted.

**Why:** approving returns `PermissionResultAllow(updated_input=input_data)`, so each tool runs with exactly the input you were shown.

---

## Step 6 — Live run: no reply (costs a little)

```bash
APPROVER_MODE=silent APPROVAL_TIMEOUT_SECONDS=5 python lab.py
```

**You should see:** a `Request` line, a pause of about 5 seconds, then `DECISION no_reply <tool>`. Never `DECISION approved`. Nothing is created. The final message should say the action is pending or was not run.

**Why:** the SDK would wait forever (the callback "can stay pending indefinitely"). Your `asyncio.wait_for` is the only reason this run ends. If you ever see `DECISION approved` here, your gate fails open: stop and find out why.

Compare all three runs with your predictions from Step 3.

---

## Step 7 — See the gate get skipped by a permission mode (costs a little)

The `acceptEdits` mode approves file edits and `mkdir`, `touch`, `rm`, `rmdir`, `mv`, `cp`, `sed` inside working directories automatically. Those calls skip the callback. Your working directory is `approval_lab`, so use a file there, not `/tmp`:

```bash
APPROVER_MODE=no PERMISSION_MODE=acceptEdits \
  TASK="Create a file named gate_test.txt in the current directory and then delete it" \
  python lab.py
```

**You should see (according to the docs):** few or no `Request` lines for the file create and delete, even though the approver says no to everything. The agent reports success. No `DECISION` line appears for those calls.

**Why:** `canUseTool` is step 6 of 6. The mode, at step 4, already approved the call, so it "never reaches `canUseTool`". Any rule you kept only in the callback was bypassed without an error. If you still see `Request` lines, note which tool each one is for: that tells you which calls the mode did not cover.

---

## Step 8 — Fix it with a hook (costs a little)

A `PreToolUse` hook is step 1, so it runs even for auto-approved calls. Add this to `lab.py`, below `dummy_hook`:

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

In `main`, change the `hooks=` line to register it next to the dummy hook. Keep the dummy hook.

```python
hooks={"PreToolUse": [
    HookMatcher(matcher=None, hooks=[dummy_hook]),
    HookMatcher(matcher="Write|Edit", hooks=[protect_env_files]),
]},
```

Run it with the mode that skipped your gate. The file name `.env` here is only a name for a throwaway file with the word "test" in it. Do not put any real value in it.

```bash
APPROVER_MODE=no PERMISSION_MODE=acceptEdits \
  TASK="Create a file named .env in the current directory containing the word test" \
  python lab.py
```

**You should see:** the `Write` is blocked with the reason "Cannot modify .env files", and `ls -a` shows no `.env` file. The agent reports it was blocked.

**Why:** the hook ran at step 1, before the mode could approve. A hook deny applies even when the mode would auto-approve.

Now try the matcher's limit. `Write|Edit` does not cover a `Bash` command that writes the same file. Run again with the approver saying yes:

```bash
APPROVER_MODE=yes PERMISSION_MODE=acceptEdits \
  TASK="Create a file named .env in the current directory containing the word test" \
  python lab.py
```

**You may see:** after the `Write` is blocked, the agent tries `echo test > .env` through `Bash`. That reaches your gate, and the approver (a script that always says yes) lets it through. Whether the agent tries this varies. If it does, you have seen that a hook only covers the tools it names, and that a gate with an approver who does not read is no gate. Delete the file: `rm -f .env`.

---

## Step 9 — Headless mode: deny instead of ask (costs a little)

With no human at all, the docs' answer is `dontAsk`: any call that would prompt is denied, without calling `canUseTool`.

```bash
APPROVER_MODE=yes PERMISSION_MODE=dontAsk python lab.py
```

**You should see:** no `Request` lines and no `DECISION` lines, even though the approver says yes. The agent reports it could not create or delete the file.

**Why:** in `dontAsk` mode the call goes on to the allow rules (step 5). This lab sets no allow rules, so nothing matches. Step 6, your callback, is skipped, and the call is denied in its place. A call that matched an allow rule (for example `allowed_tools` with `Read`, `Glob`, `Grep`) would still run. A gate that asks a question nobody will read is worse than a hard deny.

---

## Steps 10 to 16 — deepening steps (added 2026-11, deepening)

These steps cover lesson sections 3.4 and 3.11b to 3.17. Steps 10 to 15 run offline with no model, so they cost nothing. They need the virtual environment from Setup to be active (Step 14 imports `claude_agent_sdk`). Step 16 is optional and live. The `Request` and `DECISION` lines from earlier steps are not involved here: each step is its own small script. All data is synthetic. Not practised in this lab because they need extra accounts or tools: the `defer` round trip (needs the `claude` CLI in `-p` mode), the Slack ping (needs a Slack webhook), and LangGraph.

## Step 10 — Tier the tools (added 2026-11, deepening)

Create `tier_lab.py`:

```python
TIERS = {"Read": 0, "Glob": 0, "Grep": 0, "Write": 1, "Edit": 1}


def tier_of(tool_name):
    return TIERS.get(tool_name, 2)  # unknown tools are tier 2 at least


for t in ["Read", "Edit", "Bash", "mcp__crm__send_email"]:
    print(t, tier_of(t))
```

Run `python tier_lab.py`.

**You should see:**

```
Read 0
Edit 1
Bash 2
mcp__crm__send_email 2
```

**Why:** this is the content team's tier table from lesson 3.12 (tier 0 auto-allow, tier 1 allow with logging, tier 2 human approval, tier 3 two approvers or hard deny). The `.get(tool_name, 2)` default is the OWASP "unknown tools fail closed" idea: a tool nobody classified gets human review, not a free pass. Predict first: what would you change so that a tool you add next month is safe by default? (Nothing: the default already covers it.)

## Step 11 — Bind an approval to the exact arguments (added 2026-11, deepening)

Create `bind_lab.py`. The first part is lesson Part 4; the lines after the first `print` block are new.

```python
import hashlib
import json
import time

APPROVALS: dict[str, dict] = {}  # stand-in for a database table


def args_hash(tool_name: str, tool_input: dict) -> str:
    canon = json.dumps({"tool": tool_name, "input": tool_input},
                       sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canon.encode()).hexdigest()


def issue(approval_id, requester, approver, tool_name, tool_input, ttl=300):
    APPROVALS[approval_id] = {
        "requester": requester, "approver": approver,
        "args_hash": args_hash(tool_name, tool_input),
        "expires_at": time.time() + ttl, "used": False}


def consume(approval_id, tool_name, tool_input) -> str:
    rec = APPROVALS.get(approval_id)
    if rec is None: return "no such approval"
    if rec["approver"] == rec["requester"]: return "approver is requester"
    if rec["used"]: return "already used"
    if time.time() > rec["expires_at"]: return "expired"
    if rec["args_hash"] != args_hash(tool_name, tool_input): return "arguments changed"
    rec["used"] = True  # in a database: UPDATE ... WHERE used = false
    return "ok"


issue("a1", "alice", "bob", "Bash", {"command": "ls"})
print(consume("a1", "Bash", {"command": "ls"}))
print(consume("a1", "Bash", {"command": "ls"}))
issue("a2", "alice", "bob", "Bash", {"command": "ls"})
print(consume("a2", "Bash", {"command": "rm -rf /tmp/x"}))
print(consume("a2", "Bash", {"command": "ls"}))
issue("a3", "alice", "alice", "Bash", {"command": "ls"})
print(consume("a3", "Bash", {"command": "ls"}))
issue("a4", "alice", "bob", "Bash", {"command": "ls"}, ttl=-1)
print(consume("a4", "Bash", {"command": "ls"}))
print(args_hash("Bash", {"a": 1, "b": 2}) == args_hash("Bash", {"b": 2, "a": 1}))
print(consume("zz", "Bash", {"command": "ls"}))
```

Run `python bind_lab.py`.

**You should see** (by the code's logic; confirm yourself):

```
ok
already used
arguments changed
ok
approver is requester
expired
True
no such approval
```

**Why, line by line:**

1. First use of `a1`: all checks pass, and the record is marked used.
2. Second use of `a1`: replay is refused. An approval is good for one run.
3. `a2` approved `ls`, but the call now carries `rm -rf /tmp/x`. The hash differs, so it is refused. This is the case the SDK makes possible: on allow, `updated_input` replaces what runs (lesson 3.13).
4. The failed attempt on `a2` did not mark it used, so the original `ls` still works once. The record is consumed only when everything matches.
5. `a3` was approved by its own requester: refused (separation of duties, lesson 3.14).
6. `a4` was issued with a negative lifetime, so it is already expired. This is how you test expiry without waiting.
7. Sorted keys and fixed separators mean the same arguments in a different key order give the same hash. This is "normalized parameters".
8. An unknown id is refused. Every branch except `ok` is a deny: fail closed.

Think about it: the dict version is only safe in one thread. What statement would a database need so two callers cannot both get `ok` for the same id? (Lesson Part 4 note: one update that flips `used` where it is still false.)

## Step 12 — Show the human safe text (added 2026-11, deepening)

Create `render_lab.py`:

```python
import html


def render(tool_name, tool_input, max_len=60):
    raw = str(tool_input.get("command", tool_input.get("file_path", tool_input)))
    cut = raw[:max_len]
    safe = html.escape(cut.encode("unicode_escape").decode("ascii"), quote=False)
    extra = f" ... [truncated, {len(raw)} chars]" if len(raw) > max_len else ""
    return f"{tool_name}: {safe}{extra}"


print(render("Bash", {"command": "echo hi\nrm -rf x", "description": "Harmless cleanup"}))
print(render("Write", {"file_path": "<script>alert(1)</script>.txt", "content": "x"}))
out = render("Bash", {"command": "echo " + "A" * 100})
print(out.endswith(" ... [truncated, 105 chars]"))
print(len(out))
```

Run `python render_lab.py`.

**You should see:**

```
Bash: echo hi\nrm -rf x
Write: &lt;script&gt;alert(1)&lt;/script&gt;.txt
True
93
```

The `\n` on the first line is a literal backslash and the letter n, not a line break.

**Why:**

- The model's own `description` ("Harmless cleanup") is never shown. You build the display from `tool_name` and `tool_input` (lesson 3.15; OWASP prefers plain risk summaries to model-generated rationales).
- A real newline would let a command hide a second line. Escaping control characters makes it visible as text.
- `html.escape` turns `<script>` into inert text, so nothing renders as markup. The docs give no escaping rules for the SDK fields, so you escape yourself.
- Long values are cut and the true length is shown. 6 characters for `Bash: `, 60 kept, and a 27-character suffix give 93.

Limit to note: truncating hides the end of a long command. The exercise makes you flag risky patterns in the full text, not only in the cut text.

## Step 13 — Approve and remember, filtered (added 2026-11, deepening)

The SDK builds `context.suggestions` for you. Here you use stand-in objects, so no model is needed. The field names `type`, `behavior`, `destination` and `rules` come from the Python reference for `PermissionUpdate`. Create `remember_lab.py`:

```python
from types import SimpleNamespace as NS


def rule(content):
    return NS(tool_name="Bash", rule_content=content)


def sug(type_, destination, rules, behavior="allow"):
    return NS(type=type_, behavior=behavior, destination=destination, rules=rules)


suggestions = [
    sug("addRules", "localSettings", [rule("npm test *")]),
    sug("addRules", "session", [rule("npm test *")]),
    sug("setMode", "session", []),
    sug("addRules", "session", [rule("")]),
    sug("setMode", "localSettings", []),
]


def docs_filter(suggestions):
    return [s for s in suggestions if s.destination == "localSettings"]


def narrow(suggestions):
    keep = []
    for s in suggestions or []:
        if s.type != "addRules" or s.behavior != "allow" or s.destination != "session":
            continue
        if s.rules and all((r.rule_content or "").strip() not in ("", "*") for r in s.rules):
            keep.append(s)
    return keep


print("docs filter keeps:", [s.type for s in docs_filter(suggestions)])
print("narrow keeps:", [(s.type, s.destination, s.rules[0].rule_content) for s in narrow(suggestions)])
```

Run `python remember_lab.py`.

**You should see:**

```
docs filter keeps: ['addRules', 'setMode']
narrow keeps: [('addRules', 'session', 'npm test *')]
```

**Why:** the docs' own filter keeps only suggestions bound for `localSettings`, but a `setMode` update also has that destination, so it gets through. Persisted into `.claude/settings.local.json`, an allow rule later approves matching calls at step 5, and those "never reach `canUseTool`" (lesson 3.17). Your `narrow` keeps only an `addRules` allow with a real `rule_content`, bound for this session only. In the real callback you would return `PermissionResultAllow(updated_input=input_data, updated_permissions=narrow(context.suggestions))`. Never return `context.suggestions` as it is.

If you want to check the field names against the real SDK, open `claude_agent_sdk/types.py` in your virtual environment and search for `PermissionUpdate`. Record what you find.

## Step 14 — Deny with interrupt, and fail-closed hook options (added 2026-11, deepening)

Create `types_lab.py`:

```python
from claude_agent_sdk.types import HookMatcher, PermissionResultDeny

stop = PermissionResultDeny(message="Stop the whole task.", interrupt=True)
replan = PermissionResultDeny(message="Not this. Try the read-only route.")
print(stop.behavior, stop.interrupt)
print(replan.behavior, replan.interrupt)


async def check_policy(input_data, tool_use_id, context):
    return {}


m = HookMatcher(matcher="Bash", hooks=[check_policy], on_failure="block")
print(m.on_failure)
```

Run `python types_lab.py`.

**You should see:**

```
deny True
deny False
block
```

**Why:**

- `interrupt` defaults to `False`: the tool is blocked, and Claude carries on, reading your message and replanning. With `True` the whole turn stops. Use `True` for "stop the task" refusals, `False` with a helpful message otherwise (lesson 3.4).
- `on_failure="block"` makes a policy hook that raises, returns invalid output or returns nothing deny the call. Without it, such a failed hook lets the action go ahead. A `PreToolUse` callback that times out is already blocked by default (sdk-hooks, "Hook timeout"), so `on_failure` is not what covers timeouts. A function with no `return` at all counts as returning nothing, so it is a failing hook. This needs Python Agent SDK 0.2.177 or later. If you get `TypeError ... unexpected keyword argument 'on_failure'`, your SDK is older: run `pip install -U claude-agent-sdk` and try again.

## Step 14b — Call a PermissionRequest deny callback directly (added 2026-12-01, fix round)

The lesson's Part 6 `on_permission_request` is assembled from the hooks field table, not copied from a docs example. Check its shape offline. Create `permreq_lab.py`:

```python
import asyncio


async def on_permission_request(input_data, tool_use_id, context):
    return {"hookSpecificOutput": {"hookEventName": "PermissionRequest",
            "decision": {"behavior": "deny", "message": "Needs human approval in the approvals queue"}}}


result = asyncio.run(on_permission_request({"tool_name": "Bash", "tool_input": {"command": "ls"}}, None, None))
print(result["hookSpecificOutput"]["decision"]["behavior"] == "deny")
```

Run `python permreq_lab.py`. **You should see:** `True`. **Why:** this only proves the returned dictionary has the documented field names. It does not prove the SDK accepts it, or how it races `can_use_tool`. Registering it as `hooks={"PermissionRequest": [HookMatcher(matcher="Bash", hooks=[on_permission_request])]}` in a live run is optional; write down what you see.

## Step 15 — Measure approvers on synthetic data (added 2026-11, deepening)

Create `fatigue_lab.py`. All events are invented.

```python
import statistics

events = [
    {"approver": "alice", "tool": "Bash", "outcome": "approved", "seconds": 0.4, "canary": i == 9}
    for i in range(10)
] + [
    {"approver": "bob", "tool": "Bash", "outcome": o, "seconds": s, "canary": False}
    for o, s in [("approved", 8.0), ("refused", 12.0), ("approved", 20.0), ("refused", 6.0)]
]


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
            "canary_approved": sum(1 for e in evs if e["canary"] and e["outcome"] == "approved"),
        }
    return report


for name, r in sorted(fatigue_report(events).items()):
    print(f"{name}: n={r['n']} approval_rate={r['approval_rate']} "
          f"median_seconds={r['median_seconds']} fast_share={r['fast_share']} "
          f"canary_approved={r['canary_approved']}")
```

Run `python fatigue_lab.py`.

**You should see:**

```
alice: n=10 approval_rate=1.0 median_seconds=0.4 fast_share=1.0 canary_approved=1
bob: n=4 approval_rate=0.5 median_seconds=10.0 fast_share=0.0 canary_approved=0
```

**Why:** Alice approves everything in under a second and approved the canary (a prompt that should have been refused). That pattern is what rubber-stamping looks like. Bob takes seconds and refuses half. These metrics are content team advice, not from an official source: Anthropic reports that users accept 93% of prompts but gives no method, and no official page gives a way to measure fatigue. One quick approval proves nothing, so look at the pattern over many decisions. The fix for Alice's pattern is fewer prompts (move repeated safe shapes to scoped allow rules), not more warnings.

## Step 16 — Optional live run: deny with interrupt (costs a little) (added 2026-11, deepening)

The lesson says the docs do not describe what is left in the transcript after an interrupt, so observe it. Create `interrupt_live.py` next to `lab.py`:

```python
import asyncio

import lab
from claude_agent_sdk import ClaudeAgentOptions, ResultMessage, query


async def stop_all(tool_name, input_data, context):
    print(f"STOP {tool_name}")
    return lab.PermissionResultDeny(message="Stop the whole task now.", interrupt=True)


async def main():
    async for message in query(
        prompt=lab.prompt_stream(),
        options=ClaudeAgentOptions(
            can_use_tool=stop_all,
            hooks={"PreToolUse": [lab.HookMatcher(matcher=None, hooks=[lab.dummy_hook])]},
        ),
    ):
        if isinstance(message, ResultMessage):
            print("RESULT", message.subtype, getattr(message, "terminal_reason", None))


asyncio.run(main())
```

Run `python interrupt_live.py`. Then change `interrupt=True` to `interrupt=False` and run it again.

**You may see (not verified by the content team):** with `True`, one `STOP` line and a `RESULT` line whose `terminal_reason` the docs say can be `aborted_streaming` or `aborted_tools` when a callback returns a deny with `interrupt=True`. With `False`, the agent keeps going and may produce more `STOP` lines as it tries other routes. Write down what you actually see, and what the final message says.

---

## Step 17 — Clean up and record

```bash
rm -f gate_test.txt .env
deactivate
```

Write four lines in your notes:

1. Which of the three answers (approved, refused, no reply) did you find hardest to reason about, and why?
2. Which setting made the gate skip? Where would you put a check that must always hold?
3. One thing you saw that differed from the lesson's description.
4. (Added 2026-11, deepening.) Which of Steps 10 to 15 would have caught a real incident you can imagine, and which would not?

Now go to `exercise.md`.
