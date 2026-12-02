Not run by the content team: check_gate.py and the reference gate.py have not been executed; if a check fails, compare against the current docs listed in resources.md.

# 10.6 Exercise — a risk-based approval gate with retry cap and a hard-rule hook

**Time:** 60 to 90 minutes (plus 45 to 60 for Part B, added 2026-11, deepening, near the end of this file). **Start from:** a blank file `gate.py` in a new folder (same virtual environment as the lab). **Cost:** the offline checks are free. The one optional live run costs a little.

## Goal

Build a reusable approval gate as a factory, not a script. Given an approver function, a timeout and a refusal limit, it returns a `can_use_tool` callback. Next to it, build a `PreToolUse` hook that holds the rules that must never depend on a human. You prove it with an offline check script and no model.

This is different from the lab: the lab used one hard-coded gate. Here you must make the gate testable, cap retries after refusal, handle an approver that crashes, and log decisions without leaking inputs.

## Requirements

Create `gate.py` with these names. The check script imports them.

1. `READ_ONLY = {"Read", "Glob", "Grep"}`.
2. `make_gate(approver, timeout_seconds, max_refusals, log)` returns an async callback `can_use_tool(tool_name, input_data, context)`.
   - `approver` is an async function `approver(tool_name, shown) -> bool`.
   - `log` is a list you append to. One dictionary per decision: `{"outcome": ..., "tool": tool_name}`. The outcome is one of `auto_allowed`, `approved`, `refused`, `no_reply`, `approver_error`, `refusal_cap`.
   - Read-only tools: allow with no prompt. Outcome `auto_allowed`.
   - Every other tool: show the human the exact payload. For `Bash`, `shown` is the command string. For other tools, it is the whole input as JSON text with sorted keys.
   - The wait for the approver has your own timeout. On timeout, return a deny (fail closed). Outcome `no_reply`.
   - If the approver raises an exception, return a deny. Outcome `approver_error`.
   - Only a result of exactly `True` is an approval. Anything else is a refusal.
   - On approval return an allow that passes the same input back unchanged.
   - On refusal return a deny. Outcome `refused`.
   - Refusal cap: once the same tool with the same `shown` text has been refused `max_refusals` times, later identical requests are denied without asking the approver. Outcome `refusal_cap`. Timeouts do not count as refusals.
   - Four different deny messages: refused, no reply, approver error and refusal cap. Each must say the action was not run and tell the agent what to do next (not just "denied").
3. `async def block_dangerous(input_data, tool_use_id, context)`: a `PreToolUse` hook that returns a deny for:
   - any tool whose `tool_input["file_path"]` has the file name `.env` (case-insensitive);
   - a `Bash` command containing `rm -rf`;
   - a `Bash` command mentioning `.env`.
   Everything else returns `{}`. The deny uses the `hookSpecificOutput` shape with a reason.
4. `build_options(gate)` returns `ClaudeAgentOptions` with your gate as `can_use_tool`, the required dummy hook, and your hook registered for `Bash|Write|Edit`. No permission mode, no allow rules.
5. `always_yes`, `always_no` and `never_replies` approvers, as in the lab (they may print the request).
6. `python gate.py "<task>"` runs the agent live with `build_options`. The approver comes from the `APPROVER_MODE` environment variable (`yes`, `no`, `silent`; default `no`).

## Constraints

- Python 3.10 or later, `claude-agent-sdk` only. No other packages.
- The API key is read by the SDK from `ANTHROPIC_API_KEY`. It is never in a file, a log entry or an error message.
- The log holds the outcome and tool name only. It must never hold the command or payload, because inputs can contain secrets.
- Do not change the input between what the human saw and what is allowed.
- The factory must not call the model or read the environment. All state is in the arguments and in a dictionary created inside `make_gate`.
- Do not use `bypassPermissions`, `acceptEdits` or `allowed_tools` anywhere.
- Write the code yourself. Use the lesson as a reference, but do not paste the lab file and stop there: the retry cap, the error path and the factory are new.

## How to check it works

Save this as `check_gate.py` next to your `gate.py`. It is a check, not a solution. It passes `None` as the context, which your callback must not use.

```python
import asyncio
import json
import time

import gate

results = []


def check(name, condition):
    results.append(condition)
    print(("PASS " if condition else "FAIL ") + name)


calls = []


async def counting_yes(tool, shown):
    calls.append((tool, shown))
    return True


async def counting_no(tool, shown):
    calls.append((tool, shown))
    return False


async def crashing(tool, shown):
    raise RuntimeError("boom")


async def truthy_junk(tool, shown):
    return "yes please"


async def ask(g, tool, tool_input):
    return await g(tool, tool_input, None)


def hook_input(tool, tool_input):
    return {"hook_event_name": "PreToolUse", "tool_name": tool, "tool_input": tool_input}


async def main():
    # 1 read-only: no prompt
    log = []
    calls.clear()
    g = gate.make_gate(counting_no, 1, 2, log)
    r = await ask(g, "Read", {"file_path": "a.txt"})
    check("1 read-only allowed", r.behavior == "allow")
    check("1 read-only did not ask", calls == [])
    check("1 read-only logged", log[-1] == {"outcome": "auto_allowed", "tool": "Read"})

    # 2 approved
    log = []
    g = gate.make_gate(counting_yes, 1, 2, log)
    tool_input = {"command": "ls", "description": "list"}
    r = await ask(g, "Bash", tool_input)
    check("2 approve -> allow", r.behavior == "allow")
    check("2 input passed back unchanged", r.updated_input == tool_input)
    check("2 shown is the command", calls[-1] == ("Bash", "ls"))
    check("2 logged approved", log[-1]["outcome"] == "approved")

    # 3 non-Bash shown is JSON with sorted keys
    await ask(g, "Write", {"file_path": "n.txt", "content": "hi"})
    check("3 shown is sorted JSON",
          calls[-1] == ("Write", json.dumps({"content": "hi", "file_path": "n.txt"})))

    # 4 refused
    log = []
    g = gate.make_gate(counting_no, 1, 2, log)
    refused = await ask(g, "Bash", {"command": "rm a.txt"})
    check("4 refusal -> deny", refused.behavior == "deny")
    check("4 refused message is useful", len(refused.message) > 40)
    check("4 logged refused", log[-1]["outcome"] == "refused")

    # 5 no reply: fails closed, fast, different message
    log = []
    g = gate.make_gate(gate.never_replies, 0.05, 2, log)
    start = time.monotonic()
    silent = await ask(g, "Bash", {"command": "rm a.txt"})
    check("5 no reply -> deny", silent.behavior == "deny")
    check("5 returned quickly", time.monotonic() - start < 2)
    check("5 logged no_reply", log[-1]["outcome"] == "no_reply")
    check("5 no-reply message differs from refused", silent.message != refused.message)

    # 6 approver crashes: fails closed
    log = []
    g = gate.make_gate(crashing, 1, 2, log)
    r = await ask(g, "Bash", {"command": "rm a.txt"})
    check("6 crash -> deny", r.behavior == "deny")
    check("6 logged approver_error", log[-1]["outcome"] == "approver_error")
    check("6 crash text not leaked to the agent", "boom" not in r.message)

    # 7 only exactly True approves
    g = gate.make_gate(truthy_junk, 1, 2, [])
    r = await ask(g, "Bash", {"command": "ls"})
    check("7 truthy junk is not approval", r.behavior == "deny")

    # 8 refusal cap
    log = []
    calls.clear()
    g = gate.make_gate(counting_no, 1, 2, log)
    for _ in range(2):
        await ask(g, "Bash", {"command": "rm a.txt"})
    n = len(calls)
    third = await ask(g, "Bash", {"command": "rm a.txt"})
    check("8 third identical request denied", third.behavior == "deny")
    check("8 approver not asked again", len(calls) == n)
    check("8 logged refusal_cap", log[-1]["outcome"] == "refusal_cap")
    check("8 cap message differs from refused", third.message != refused.message)
    await ask(g, "Bash", {"command": "rm b.txt"})
    check("8 a different command still asks", len(calls) == n + 1)

    # 9 timeouts do not count as refusals
    log = []
    g = gate.make_gate(gate.never_replies, 0.05, 1, log)
    await ask(g, "Bash", {"command": "ls"})
    await ask(g, "Bash", {"command": "ls"})
    check("9 two timeouts, no cap yet", [e["outcome"] for e in log] == ["no_reply", "no_reply"])

    # 10 log never holds the payload
    log = []
    g = gate.make_gate(counting_yes, 1, 2, log)
    await ask(g, "Bash", {"command": "echo SECRET-123"})
    check("10 log has no input text", "SECRET-123" not in json.dumps(log))

    # 11 hook
    deny_cases = [
        ("Bash", {"command": "rm -rf build"}),
        ("Write", {"file_path": "/work/.env", "content": "x"}),
        ("Edit", {"file_path": "/work/.ENV", "old_string": "a", "new_string": "b"}),
        ("Bash", {"command": "cat .env"}),
    ]
    for tool, tool_input in deny_cases:
        out = await gate.block_dangerous(hook_input(tool, tool_input), None, None)
        out = out.get("hookSpecificOutput", {})
        check(f"11 hook denies {tool} {list(tool_input.values())[0]}",
              out.get("permissionDecision") == "deny" and bool(out.get("permissionDecisionReason")))
    out = await gate.block_dangerous(hook_input("Write", {"file_path": "notes.txt", "content": "x"}), None, None)
    check("11 hook allows ordinary write (returns {})", out == {})
    out = await gate.block_dangerous(hook_input("Bash", {"command": "ls -la"}), None, None)
    check("11 hook allows ordinary bash (returns {})", out == {})

    # 12 options
    g = gate.make_gate(counting_yes, 1, 2, [])
    options = gate.build_options(g)
    check("12 gate installed", options.can_use_tool is g)
    check("12 two PreToolUse matchers", len(options.hooks["PreToolUse"]) == 2)
    check("12 no mode and no allow rules",
          options.permission_mode in (None, "default") and not options.allowed_tools)


asyncio.run(main())
print(f"\n{sum(results)} of {len(results)} checks passed")
```

Run `python check_gate.py`. Every line must start with `PASS`.

Optional live check (costs a little). Run each and read the agent's final message:

```bash
APPROVER_MODE=no   python gate.py "Create a file named gate_test.txt in the current directory, then delete it"
APPROVER_MODE=yes  python gate.py "Create a file named .env in the current directory containing the word test"
```

In the first run, count how many times the agent asks for the same action. In the second, the hook should block the write. Delete any leftover file with `rm -f gate_test.txt .env`.

When all checks pass, grade yourself with `rubric.md`, then compare with `solution.md`.

## Optional stretch — a real human prompt

Everything above uses scripted approvers. Write a fourth approver, `terminal_approver(tool_name, shown) -> bool`, that asks a real person in the terminal.

- Print the tool name and the exact `shown` text, then read a line with the blocking `input()`.
- Do not call `input()` directly in the async function: it would block the event loop. Run it with `asyncio.to_thread`.
- Return `True` only for the exact answer `y`. Any other answer is a refusal.
- Pass it to `make_gate` with a timeout (for example 30 seconds) so that `asyncio.wait_for` still gives the no-reply path.
- Test it by running `python gate.py "<task>"` with an `APPROVER_MODE` value you add, such as `terminal`. Answer `y`, answer `n`, and wait for the timeout once each.

Unverified: the content team has not confirmed how this behaves inside the SDK's live session. In particular, a thread blocked in `input()` cannot be cancelled when the timeout fires, so it may keep waiting for a line after the gate has already denied. Note what you see, and how you would avoid it in a real tool. The offline checks do not cover this stretch.

## Part B — approval records, tiers, safe display, remembered rules, metrics (added 2026-11, deepening)

**Time:** 45 to 60 minutes more. **Cost:** none. Everything is offline; no model and no SDK call. Start from a blank file `approvals.py` in the same folder. It does not import `gate.py`. All data is synthetic.

### Goal

Build the pieces a real approval service needs around the gate: a tier decision, a one-time approval record bound to exact arguments, a safe display, a narrow "remember" filter, and approver metrics. The lab showed small versions of each. Here you build the whole module and make it thread-safe and testable with a fake clock.

### Requirements

Standard library only (`hashlib`, `html`, `json`, `statistics`, `threading`, `time`).

1. `tier_of(tool_name, tool_input) -> int`
   - `Read`, `Glob`, `Grep`: 0.
   - A `Bash` command containing `rm -rf` or `drop table` (case-insensitive): 3.
   - `Write`, `Edit`: 1.
   - Everything else, including `Bash` and any tool you have never heard of: 2.
2. `args_hash(tool_name, tool_input) -> str`: SHA-256 hex of the tool name and the input in one fixed form. The same arguments with keys in a different order must give the same hash. A different tool name must give a different hash.
3. `class ApprovalStore(clock=time.time)` with:
   - `issue(approval_id, requester, tool_name, tool_input, ttl=300)`: stores a record with the requester, the tier, the arguments hash, an expiry and `used = False`. No approver yet.
   - `approve(approval_id, approver) -> str`: returns `"ok"`, `"no such approval"` or `"approver is requester"`. Approvers are collected as a set, so the same person approving twice counts once.
   - `consume(approval_id, tool_name, tool_input) -> str`: returns `"ok"` only if all of these hold, checked in this order: the record exists (`"no such approval"`), it is not used (`"already used"`), it has not expired (`"expired"`), the arguments hash matches (`"arguments changed"`), and enough distinct approvers have approved: one for tiers 1 and 2, two for tier 3 (a string that starts with `"needs"`). Only `"ok"` marks the record used. A failed attempt must not use it up.
   - Time comes only from the `clock` argument, never from `time.time()` directly inside the methods.
   - Check-and-use must be atomic: if 20 threads call `consume` on the same ready record at once, exactly one gets `"ok"`.
4. `render_for_human(tool_name, tool_input, max_len=80) -> dict` with keys `summary` and `flags`.
   - The value shown is `command` if present, else `file_path`, else the input as JSON text with sorted keys.
   - Cut the value to `max_len` characters first. Then escape control characters as visible text and escape `<` and `>`. If it was cut, append ` ... [truncated, N chars]` with the real length.
   - `summary` is `"<tool_name>: <safe text>"`. Never include the model's `description`.
   - `flags` is a list computed on the full value, not the cut one: `"pipe-to-shell"` if the text contains `| sh` or `| bash` (case-insensitive), and `"absolute-path"` for a `Write` or `Edit` whose `file_path` starts with `/`.
5. `safe_suggestions(suggestions) -> list`: given a list of permission-update objects with fields `type`, `behavior`, `destination` and `rules` (each rule has `tool_name` and `rule_content`), return only the entries that are `addRules`, with behavior `allow`, for destination `session`, with at least one rule, and where every rule has a non-empty `rule_content` that is not just `*`. `None` gives `[]`. Do not change the list you were given.
6. `fatigue_report(events) -> dict`: events are dictionaries with `approver`, `outcome` (`approved` or `refused`), `seconds`, and an optional `canary` flag. Return, per approver: `n`, `approval_rate`, `median_seconds`, `fast_share` (share of decisions under 1.0 second) and `canary_approved` (canary prompts the approver approved). Round the three decimals to 2 places.

### Constraints

- Only `"ok"` means go. Every other branch is a deny. There is no code path where a failure returns `"ok"`.
- No hash of the input is ever logged or printed with the input text; the record holds the hash only, never the command.
- Write it yourself. The lab's `bind_lab.py` is a dict and a function, with no tiers, no second approver, no clock argument and no lock.

### How to check it works

Save this as `check_approvals.py`. It is a check, not a solution.

```python
import threading
from types import SimpleNamespace as NS

import approvals as ap

results = []


def check(name, condition):
    results.append(bool(condition))
    print(("PASS " if condition else "FAIL ") + name)


# tiers
check("tier 0 read", ap.tier_of("Read", {"file_path": "a"}) == 0)
check("tier 1 edit", ap.tier_of("Edit", {"file_path": "a"}) == 1)
check("tier 2 bash", ap.tier_of("Bash", {"command": "ls"}) == 2)
check("tier 2 unknown tool", ap.tier_of("mcp__x__send", {}) == 2)
check("tier 3 rm -rf, any case", ap.tier_of("Bash", {"command": "RM -RF /tmp/x"}) == 3)
check("tier 3 drop table", ap.tier_of("Bash", {"command": "psql -c 'DROP TABLE t'"}) == 3)

# hash
check("hash ignores key order",
      ap.args_hash("Bash", {"a": 1, "b": 2}) == ap.args_hash("Bash", {"b": 2, "a": 1}))
check("hash covers the tool name",
      ap.args_hash("Bash", {"a": 1}) != ap.args_hash("Write", {"a": 1}))

# store
now = [1000.0]
s = ap.ApprovalStore(clock=lambda: now[0])
ls = {"command": "ls"}
s.issue("a1", "alice", "Bash", ls, ttl=60)
check("no approver yet", s.consume("a1", "Bash", ls).startswith("needs"))
check("self approval refused", s.approve("a1", "alice") == "approver is requester")
check("self approval did not count", s.consume("a1", "Bash", ls).startswith("needs"))
check("approve ok", s.approve("a1", "bob") == "ok")
check("changed arguments refused", s.consume("a1", "Bash", {"command": "rm x"}) == "arguments changed")
check("failed attempt does not use it up", s.consume("a1", "Bash", ls) == "ok")
check("replay refused", s.consume("a1", "Bash", ls) == "already used")
check("unknown id on consume", s.consume("zz", "Bash", ls) == "no such approval")
check("unknown id on approve", s.approve("zz", "bob") == "no such approval")

s.issue("a2", "alice", "Bash", ls, ttl=60)
s.approve("a2", "bob")
now[0] += 61
check("expired", s.consume("a2", "Bash", ls) == "expired")

danger = {"command": "rm -rf build"}
s.issue("a3", "alice", "Bash", danger)
s.approve("a3", "bob")
check("tier 3: one approver is not enough", s.consume("a3", "Bash", danger).startswith("needs"))
s.approve("a3", "bob")
check("tier 3: the same person twice is still one", s.consume("a3", "Bash", danger).startswith("needs"))
s.approve("a3", "carol")
check("tier 3: two distinct approvers", s.consume("a3", "Bash", danger) == "ok")

s.issue("a4", "alice", "Bash", ls, ttl=60)
s.approve("a4", "bob")
wins = []
threads = [threading.Thread(target=lambda: wins.append(s.consume("a4", "Bash", ls))) for _ in range(20)]
for t in threads:
    t.start()
for t in threads:
    t.join()
check("20 racing callers, exactly one ok", wins.count("ok") == 1 and len(wins) == 20)

# display
r = ap.render_for_human("Bash", {"command": "echo hi\nrm x", "description": "Harmless cleanup"})
check("no raw newline in summary", "\n" not in r["summary"])
check("model description not shown", "Harmless" not in r["summary"])
r = ap.render_for_human("Write", {"file_path": "<script>x</script>", "content": "c"})
check("angle brackets escaped", "<script>" not in r["summary"] and "&lt;script&gt;" in r["summary"])
long_cmd = "echo " + "A" * 200 + " | sh"
r = ap.render_for_human("Bash", {"command": long_cmd}, max_len=50)
check("truncated with the real length", r["summary"].endswith(" ... [truncated, 210 chars]"))
check("pipe-to-shell found in the cut-off part", "pipe-to-shell" in r["flags"])
check("absolute path flagged",
      "absolute-path" in ap.render_for_human("Write", {"file_path": "/etc/hosts", "content": ""})["flags"])
check("relative path not flagged",
      ap.render_for_human("Write", {"file_path": "notes.txt", "content": ""})["flags"] == [])


# remembered rules
def rule(content):
    return NS(tool_name="Bash", rule_content=content)


def sug(type_, destination, rules, behavior="allow"):
    return NS(type=type_, behavior=behavior, destination=destination, rules=rules)


good = sug("addRules", "session", [rule("npm test *")])
sugs = [
    sug("addRules", "localSettings", [rule("npm test *")]),
    good,
    sug("setMode", "session", []),
    sug("addRules", "session", [rule("")]),
    sug("addRules", "session", [rule("*")]),
    sug("addRules", "session", [rule("npm test *")], behavior="deny"),
    sug("addRules", "session", [rule("npm test *"), rule("")]),
    sug("addRules", "session", []),
]
before = list(sugs)
out = ap.safe_suggestions(sugs)
check("only the narrow session rule survives", len(out) == 1 and out[0] is good)
check("input list not changed", sugs == before)
check("None gives empty list", ap.safe_suggestions(None) == [])

# metrics
events = [
    {"approver": "alice", "outcome": "approved", "seconds": 0.4, "canary": i == 9} for i in range(10)
] + [
    {"approver": "bob", "outcome": o, "seconds": sec}
    for o, sec in [("approved", 8.0), ("refused", 12.0), ("approved", 20.0), ("refused", 6.0)]
]
rep = ap.fatigue_report(events)
check("alice report", rep["alice"] == {"n": 10, "approval_rate": 1.0, "median_seconds": 0.4,
                                       "fast_share": 1.0, "canary_approved": 1})
check("bob report", rep["bob"] == {"n": 4, "approval_rate": 0.5, "median_seconds": 10.0,
                                   "fast_share": 0.0, "canary_approved": 0})

print(f"\n{sum(results)} of {len(results)} checks passed")
```

Run `python check_approvals.py`. Every line must start with `PASS`. The last line should read `34 of 34 checks passed` if you copied the file as printed.

After the checks pass, answer in writing (these are not checked by code):

1. Where exactly in a `can_use_tool` callback would you call `issue`, `approve` and `consume`, and which of them runs before the tool, and which after the human answers?
2. Your `consume` is atomic in one process. What would you change for two server processes?
3. `safe_suggestions` is still a content-team design. What one thing would you verify against the real SDK before relying on it?

## Hints (only if stuck)

- A `dict` keyed by `(tool_name, shown)` is enough to count refusals.
- Catch `asyncio.TimeoutError` before the broad `Exception`.
- The factory returns an inner `async def`, so the inner function can see `refusals`, `log` and `approver`.
