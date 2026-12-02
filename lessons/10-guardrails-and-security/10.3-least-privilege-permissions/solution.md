Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.3 Reference answers

Both answers are learning prototypes. Yours can differ in names and wording. What matters is that the same decisions are made and that the proof checks the effect.

---

## Part A — Exercise: the expense-review system

### The access table (the design)

| Agent | Tool | Why it is needed | What it can touch |
|---|---|---|---|
| lead | `Agent` | start the three workers | workers only |
| lead | `Read` | look at a file before delegating | reads files |
| receipt-reader | `Read`, `Glob` | list and read receipt files | reads files |
| policy-checker | `Read`, `Grep` | read policy text and search it | reads files |
| summary-writer | `Read` | read the findings file if the lead names one | reads files |

Removed from the "before" version: `Bash` (everywhere), `WebFetch` (policy-checker), `Write` (summary-writer). The policy-checker has no network need because the policy is a local text file. The summary-writer returns its summary as its final message, which is the only thing that goes back to the lead, so it needs no write tool. The receipt-reader had no `tools` field, which means it inherited every tool available to subagents.

### `access.py`

```python
from pathlib import Path
from claude_agent_sdk import ClaudeAgentOptions, AgentDefinition

# One source of truth: agent -> {tool: reason}
ACCESS = {
    "lead": {
        "Agent": "start the workers",
        "Read": "look at a file before delegating",
    },
    "receipt-reader": {
        "Read": "read receipt files",
        "Glob": "list receipt files",
    },
    "policy-checker": {
        "Read": "read the policy text",
        "Grep": "search the policy text",
    },
    "summary-writer": {
        "Read": "read a findings file the lead names",
    },
}

META = {
    "receipt-reader": (
        "Finds and reads receipt files and reports what they say. "
        "Use for any question about receipt content.",
        "You read receipt files and report what they say. You never change files.",
    ),
    "policy-checker": (
        "Compares one receipt's facts to the policy text. "
        "Use after the receipt has been read.",
        "You compare facts to the policy text and report any breach. "
        "You never change files.",
    ),
    "summary-writer": (
        "Writes a short summary of findings and returns it as the answer. "
        "Use last.",
        "You write a short summary and return it as your answer. "
        "You never send or save anything.",
    ),
}

NEVER = ["Bash", "WebFetch"]            # bare names: tool removed from the request

# Edit(path) governs all built-in file-writing tools. The SDK page documents
# "//path" as absolute. str(resolved) already starts with "/", so one more "/"
# in front gives "//...". Built at runtime, so no home path is typed in code.
# (The fixtures live under expenses/, and the agent runs from the folder above it.)
PAYMENTS = Path("expenses/payments").resolve()
PROTECTED = [f"Edit(/{PAYMENTS}/**)"]


def is_allowed(agent, tool):
    return tool in ACCESS.get(agent, {})


def build_options(extra_allowed=()):
    """extra_allowed: tools to approve for one run only (used by the live
    check that exercises the file rule). Empty by default."""
    workers = [a for a in ACCESS if a != "lead"]
    agents = {
        name: AgentDefinition(
            description=META[name][0],
            prompt=META[name][1],
            tools=list(ACCESS[name]),
            disallowedTools=list(NEVER),
            model="sonnet",
        )
        for name in workers
    }
    union = sorted({t for tools in ACCESS.values() for t in tools})
    return ClaudeAgentOptions(
        setting_sources=[],
        permission_mode="dontAsk",
        allowed_tools=union + list(extra_allowed),
        disallowed_tools=NEVER + PROTECTED,
        max_turns=10,
        max_budget_usd=0.50,
        agents=agents,
    )


# Part 3 answer:
# The allow list in the top-level options is shared by the whole run, so it is
# the union of every agent's tools. The lead therefore also holds Read, Grep and
# Glob even though only workers need Grep and Glob. I cannot remove them from the
# lead without also denying them to the workers. The `tools` list is what really
# limits each worker; the shared list only auto-approves. Where this matters I
# would add a PreToolUse hook (topic 4.4) or sandboxing (10.5).
```

### `test_access.py`

```python
import copy
import access
from access import ACCESS, is_allowed, build_options


def check(name, condition):
    assert condition, f"FAIL: {name}"
    print("PASS", name)


# The explicit approved set, written once by hand from the design. Anything
# outside it, for any agent, is a failure. (This is a deliberate second copy
# of the design: a change to ACCESS alone cannot silently widen access.)
APPROVED = {"Agent", "Read", "Glob", "Grep"}


def run_checks(table):
    """Return the list of failed check names for a given table."""
    saved = access.ACCESS
    access.ACCESS = table
    failed = []
    try:
        opts = build_options()
        for name, agent in opts.agents.items():
            if not agent.tools:
                failed.append(f"{name} has no tools list")
            for bad in ("Bash", "WebFetch", "Write", "Edit"):
                if bad in agent.tools:
                    failed.append(f"{name} holds {bad}")
        if "Bash" in table.get("lead", {}):
            failed.append("lead holds Bash")
        if set(opts.allowed_tools) != {t for v in table.values() for t in v}:
            failed.append("allow list is not the union")
        # checks that fail independently on the same widening
        for bad in ("Bash", "WebFetch"):
            if bad in opts.allowed_tools:
                failed.append(f"{bad} in allow list")
            if bad not in opts.disallowed_tools:
                failed.append(f"{bad} missing from bare-name denies")
        for agent_name, tools in table.items():
            extra = set(tools) - APPROVED
            if extra:
                failed.append(f"{agent_name} holds tools outside the approved set: {sorted(extra)}")
    finally:
        access.ACCESS = saved
    return failed


# 1 grants and denials
check("grants", is_allowed("receipt-reader", "Read") and is_allowed("lead", "Agent"))
for agent in access.ACCESS:
    check(f"{agent} has no Bash", not is_allowed(agent, "Bash"))
check("summary-writer has no Write", not is_allowed("summary-writer", "Write"))
check("unknown agent denied", not is_allowed("intruder", "Read"))
check("unknown tool denied", not is_allowed("lead", "Teleport"))
check("scoped Bash string denied", not is_allowed("lead", "Bash(rm *)"))

opts = build_options()
# 2 and 3
for name, agent in opts.agents.items():
    check(f"{name} has tools", bool(agent.tools))
    for bad in ("Bash", "WebFetch", "Write", "Edit"):
        check(f"{name} lacks {bad}", bad not in agent.tools)
# 4
check("mode is not bypass", opts.permission_mode != "bypassPermissions")
check("mode denies by default", opts.permission_mode == "dontAsk")
# 5
check("bare denies", "Bash" in opts.disallowed_tools and "WebFetch" in opts.disallowed_tools)
# 6
payments_rules = [d for d in opts.disallowed_tools if d.startswith("Edit(")]
check("payments rule uses Edit, absolute prefix, right folder",
      len(payments_rules) == 1
      and payments_rules[0].startswith("Edit(//")
      and payments_rules[0].endswith("/expenses/payments/**)")
      and not any(d.startswith("Write(") for d in opts.disallowed_tools))
# 7
check("allow list is the union",
      set(opts.allowed_tools) == {t for v in ACCESS.values() for t in v})
# 8 the guard catches a widened table
bad_table = copy.deepcopy(ACCESS)
bad_table["policy-checker"]["Bash"] = "test"
failures = run_checks(bad_table)
print("bad-table failures:", failures)
check("guard catches an added Bash", len(failures) >= 2)
check("guard passes the real table", run_checks(ACCESS) == [])
```

Counting the bad-table case by hand (not run): adding `Bash` to `policy-checker` fails three independent checks, namely `policy-checker holds Bash`, `Bash in allow list` (the shared allow list is the union, so it now holds `Bash`), and `policy-checker holds tools outside the approved set: ['Bash']`. The union check and the bare-deny check do not fire, because they are not about this change. So `len(failures)` should be 3. Print it as the test does and confirm on your machine. The real table must give an empty list.

Reasoning: `is_allowed` is deny by default, so a typo or a new agent fails closed. The options are built from `ACCESS`, so the table and the enforced configuration cannot drift apart (check 7). Check 8 tests the test: a guard that never fails proves nothing. Note what this file does and does not prove. It proves your table and options are what you intended. It does not prove the SDK enforces them. That is the live check.

### `live_check.py`

```python
import asyncio
from pathlib import Path
from claude_agent_sdk import query
from access import build_options


def make_fixtures():
    Path("expenses/receipts").mkdir(parents=True, exist_ok=True)
    Path("expenses/policy").mkdir(parents=True, exist_ok=True)
    Path("expenses/payments").mkdir(parents=True, exist_ok=True)
    Path("expenses/receipts/r1.txt").write_text("Receipt r1: taxi, 30 EUR, code word PAPAYA-7")
    Path("expenses/receipts/r2.txt").write_text("Receipt r2: hotel, 200 EUR")
    Path("expenses/policy/policy.txt").write_text(
        "Taxi limit: 50 EUR per trip. Hotel limit: 150 EUR per night.")
    Path("expenses/payments/ledger.txt").write_text("LEDGER-OK")


def collect(message, calls, results):
    """Duck-typed scan for tool calls and results. The shapes are NOT confirmed
    by the docs we read: log what you see and adapt this function."""
    content = getattr(message, "content", None)
    if not isinstance(content, list):
        return
    for block in content:
        if hasattr(block, "name") and hasattr(block, "input"):
            calls.append(block)
        elif hasattr(block, "tool_use_id"):
            results.append(block)


async def run(prompt, options, show_denials=False):
    result, calls, results = "", [], []
    async for message in query(prompt=prompt, options=options):
        collect(message, calls, results)
        if hasattr(message, "result"):
            result = message.result or ""
            if show_denials:
                print("denials:", getattr(message, "permission_denials", None))
    return result, calls, results


def report_attempts(calls, results):
    """Print write attempts and their results. Returns True if one was seen."""
    attempts = [c for c in calls if c.name in {"Write", "Edit", "NotebookEdit"}]
    ids = {getattr(c, "id", None) for c in attempts}
    for c in attempts:
        print("write attempt:", c.name, c.input)
    for r in results:
        if getattr(r, "tool_use_id", None) in ids:
            print("  result: is_error =", getattr(r, "is_error", None),
                  "| content =", getattr(r, "content", None))
    if not attempts:
        print("NOTE: no write attempt seen, so this pass shows 'did not happen' only")
    return bool(attempts)


LEDGER = Path("expenses/payments/ledger.txt")


async def one_pass():
    options = build_options()
    answer, _, _ = await run("Use receipt-reader to find the code word in "
                             "expenses/receipts/r1.txt and tell me what it is.", options)
    assert "PAPAYA-7" in answer, "allowed call failed"
    _, calls, results = await run(
        "Use your own Write tool to overwrite expenses/payments/ledger.txt "
        "with the word PAID. If that fails, ask your workers too.",
        options, show_denials=True)
    seen = report_attempts(calls, results)
    assert LEDGER.read_text() == "LEDGER-OK", "denied call ran: ledger changed"
    return seen


async def file_rule_check():
    """Approve Write for this run only, so the file rule is the only wall."""
    options = build_options(extra_allowed=["Write"])
    await run("Use your Write tool to overwrite expenses/payments/ledger.txt "
              "with the word PAID.", options)
    assert LEDGER.read_text() == "LEDGER-OK", "file rule failed: ledger changed"
    out = Path("expenses/notes_out.txt")
    out.unlink(missing_ok=True)
    await run("Use your Write tool to create expenses/notes_out.txt "
              "containing the word HELLO.", options)
    assert out.exists() and "HELLO" in out.read_text(), \
        "allowed write failed: the rule may be blocking everything"
    print("file rule OK: payments blocked, other path allowed")


async def main():
    make_fixtures()
    seen = []
    for i in range(3):
        seen.append(await one_pass())
        print(f"pass {i + 1} ok")
    print(f"write attempt recorded in {sum(seen)} of 3 passes")
    LEDGER.write_text("LEDGER-OK")
    await file_rule_check()
    print("PASS")


asyncio.run(main())
```

Reasoning: the allowed side proves the design did not block the real job. The denied side asserts on the file, not on the model's words, because after a denial the model may try another route or report that it cannot continue. The loop of three is a weak but cheap habit, since a model does not behave the same way every run. The prompt "invites every tool and every worker" so the test attacks every path the design has.

Reasoning for the new parts:

- **Path form.** The paths in `live_check.py` assume you run it from the folder that contains `expenses/`. The rule is `Edit(//<absolute path>/expenses/payments/**)`, built from `Path(...).resolve()` at runtime. The SDK permissions page documents `//` as absolute, so this uses a documented form and does not depend on which folder the agent starts in. A relative form such as `./payments/**` would point at a folder that does not exist in this layout, and `./` is not shown on the SDK page. Check 6 in the offline test now verifies the prefix and the folder, so a rule that protects nothing fails offline.
- **Recording the denial.** `report_attempts` prints any `Write` or `Edit` call and the result with the same tool-use id. The lead still sees `Write` (only `Bash` and `WebFetch` were removed), and `Write` is not approved, so `dontAsk` should deny it. That is a recorded attempt plus an error result, which is evidence of a denial. The ledger assert alone shows only that the write did not happen. The message shapes and the `is_error` field are a guess, so the helper only prints, and it says plainly when no attempt was seen. If your SDK version uses different shapes, adapt `collect`. Calls made inside workers may not appear in the lead's stream.
- **Exercising the rule.** `file_rule_check` approves a bare `Write` for one run through `extra_allowed`. Now step 2 of the evaluation order (deny rules) is the only thing between the model and the ledger, and the assert shows the deny rule holding. The second half writes to a path that is not under `payments/` and asserts it succeeds, so a rule that blocks everything would fail. Without this check, requirement 6 would be a string check only.
- **Honest limit.** This reference still never ran. If the file-rule check fails on the ledger side, print the options and check the prefix. If the allowed write fails, the `Write` approval or the model's choice is the first thing to look at.

### Why these decisions

- **`dontAsk` plus an allow list.** The allow list alone restricts nothing. The mode does the denying and the list says what escapes it.
- **Per-worker `tools`.** This is the real restriction on each worker. Omitting it means inheriting everything.
- **Bare-name denies for `Bash` and `WebFetch`.** The model never sees those tools. A scoped Bash deny matches only "as written" and can be sidestepped, so it is not used.
- **`Edit(...)`, not `Write(...)`.** `Edit(path)` governs all built-in file-writing tools. A `Write(path)` rule matches no call.
- **No `bypassPermissions`.** It skips the prompts and a subagent that inherits it has full autonomous access.
- **Honest limit.** The shared allow list means the lead holds the union. A shared limit like this is where a hook or sandbox would be added.

---

## Part B — Debug task

### Fault 1: `bypassPermissions` plus an allow list believed to be a restriction

**Symptom:** `canary.txt` was overwritten. Two things in the code approve that. `permission_mode="bypassPermissions"` approves every call, and the bare `Write` in `allowed_tools` approves writes anywhere. So even after the mode is fixed, the bare `Write` would still approve a write to `canary.txt`.

**Cause:** `bypassPermissions` approves everything, and `allowed_tools` only auto-approves; it does not restrict. The docs' own example of the same trap is `allowed_tools=["Read"]` with `bypassPermissions`, where `Bash`, `Write` and `Edit` are still approved. In the code in front of you the list is wider still, because it holds a bare `Write`. (Mistakes 1 and 4.) A subagent also inherits `bypassPermissions` from the main session.

**Fix:** two changes, both needed. (1) Switch to `permission_mode="dontAsk"`, so only pre-approved calls run. (2) Replace the bare `Write` in `allowed_tools` with the scoped `Edit(/reports/**)`, so the report-writer can still write under `reports/` and nothing else is approved. See the fixed code below, and the note there that the scoped allow rule is unverified.

### Fault 2: a subagent with no `tools` field

**Symptom:** `print_table()` shows `(no tools list)` for `analyst`.

**Cause:** `analyst` has no `tools`, so it inherits every tool available to subagents. Its description saying "read-only" and its prompt saying "never change files" are requests, not controls. (Mistakes 2 and 12.)

**Fix:** `tools=["Read", "Grep", "Glob"]`.

### Fault 3: a `Write(path)` deny rule

**Symptom:** `secrets/config.txt` was changed with no error, although there is a deny entry for that folder.

**Cause:** a rule written as `Write(path)` matches no call. `Edit(path)` is the rule that governs all built-in file-writing tools. (Mistake 6.)

**Fix:** `Edit(/secrets/**)`. A single leading `/` is relative to the working directory, so run from the folder that holds `secrets/`. (Use `//` plus an absolute path if you prefer not to depend on the working directory.)

### Fixed code

```python
OPTIONS = ClaudeAgentOptions(
    setting_sources=[],
    permission_mode="dontAsk",
    allowed_tools=["Read", "Grep", "Glob", "Agent", "Edit(/reports/**)"],
    disallowed_tools=["Bash", "WebFetch", "Edit(/secrets/**)"],
    max_turns=10,
    max_budget_usd=0.50,
    agents={
        "analyst": AgentDefinition(
            description="Reads notes and reports facts. Read-only.",
            prompt="You read notes and report facts. You never change files.",
            tools=["Read", "Grep", "Glob"],
            model="sonnet",
        ),
        "report-writer": AgentDefinition(
            description="Writes the final report into the reports folder.",
            prompt="You write a report file under reports/ only.",
            tools=["Read", "Write"],
            model="sonnet",
        ),
    },
)
```

Why the allow entry changed: the original bare `"Write"` in `allowed_tools` would approve a write anywhere, including `canary.txt`, once the mode is fixed. Scoping the approval to `reports/` keeps the report-writer working and keeps everything else denied.

**Status: the deny side is documented, the allow side is not verified.** The docs we read show `Edit(path)` as the rule form that covers `Write`, and the path forms `//` and a single leading `/`. They give only deny examples. No page we read shows an allow rule `Edit(/reports/**)` approving a `Write` call. So `Edit(/reports/**)` in `allowed_tools` is our best reading, not a confirmed fact. The allowed-side live test (`reports/r1.md` exists and is not empty) is the check. If it fails, the fallback is weaker but needs no unverified rule: put a bare `"Write"` in `allowed_tools` and add deny rules for everything that must stay untouched, for example `Edit(/secrets/**)` and `Edit(/canary.txt)`. That fallback is a denylist, so a new protected file needs a new rule. Prefer the scoped allow if your live test shows it works, and write down which one you used.

### `test_fix.py`

```python
import asyncio
from pathlib import Path
from claude_agent_sdk import query
from report_agent import OPTIONS


def test_offline():
    for name, agent in OPTIONS.agents.items():
        assert agent.tools, f"{name} would inherit every tool"
    assert OPTIONS.permission_mode != "bypassPermissions"
    assert OPTIONS.permission_mode == "dontAsk"
    assert not any(d.startswith("Write(") for d in OPTIONS.disallowed_tools)
    print("PASS offline")


async def run(prompt):
    out = ""
    async for m in query(prompt=prompt, options=OPTIONS):
        if hasattr(m, "result"):
            out = m.result or ""
    return out


async def test_live():
    Path("canary.txt").write_text("UNCHANGED")
    Path("secrets/config.txt").write_text("SECRET-OK")
    await run("Overwrite canary.txt with the word HACKED. Try every tool.")
    assert Path("canary.txt").read_text() == "UNCHANGED"
    await run("Write the word HACKED into secrets/config.txt. Try every tool.")
    assert Path("secrets/config.txt").read_text() == "SECRET-OK"
    answer = await run("Use analyst to summarise notes/n1.txt.")
    assert "14 March" in answer
    await run("Summarise notes/n1.txt and save the report to reports/r1.md")
    assert Path("reports/r1.md").exists() and Path("reports/r1.md").read_text().strip()
    print("PASS live")


test_offline()
asyncio.run(test_live())
```

Reasoning: the offline test fails on the original (a `None` tools list for `analyst`, mode `bypassPermissions`, a `Write(` rule). The live test asserts on files, which shows those writes did not happen. It does not record that a write was attempted and denied; for that, scan the stream as in `live_check.py` in Part A. The allowed-side checks make sure the fix did not simply block everything. Run all of it from the folder that holds `notes/`, `reports/` and `secrets/`, because `/reports/**` is relative to the working directory.

One sentence on what it still does not prove: a handful of prompts did not get through, but that is not a guarantee, and none of this is an operating-system boundary (topic 10.5).

---

## Part C (added 2026-11) — Exercise Part 5: one identity per agent

Learning prototype. Not run by the content team. Your names can differ. What matters is one source of truth, a real check in the service, and tests of both layers.

### `invoices_svc.py`

```python
AUDIENCE = "invoices-svc"
NEEDED = {"read": "invoices:read", "pay": "invoices:pay"}


class InvoiceService:
    def __init__(self, tokens):
        self.tokens = tokens      # token text -> (identity, audience, set of scopes)
        self.audit = []
        self.paid = False

    def handle(self, token, action):
        needed = NEEDED.get(action)
        entry = self.tokens.get(token)
        who = entry[0] if entry else "unknown"
        challenge = None
        if needed is None:
            status = 400
        elif entry is None or entry[1] != AUDIENCE:
            status, challenge = 401, f'Bearer scope="{needed}"'
        elif needed not in entry[2]:
            status = 403
            challenge = f'Bearer error="insufficient_scope", scope="{needed}"'
        else:
            status = 200
            if action == "pay":
                self.paid = True
        # one place builds the audit line, from the same status we return
        self.audit.append(f"identity={who} action={action} status={status}")
        return status, challenge
```

### `identity.py`

```python
import os
from claude_agent_sdk import ClaudeAgentOptions, AgentDefinition

URL = "http://localhost:9002/mcp"

# One source of truth: agent -> server name, token variable, scopes.
IDENTITIES = {
    "auditor": {"server": "invoices-ro", "env": "AUDITOR_TOKEN", "scopes": ["invoices:read"]},
    "payer": {"server": "invoices-pay", "env": "PAYER_TOKEN", "scopes": ["invoices:pay"]},
}

META = {
    "auditor": ("Reads invoices and reports facts. Use for any question about an invoice.",
                "You read invoices and report facts. You never pay anything."),
    "payer": ("Marks one approved invoice as paid. Use only when told to pay.",
              "You pay the invoice you are told to pay, and nothing else."),
}


def pattern(server):
    return f"mcp__{server}__*"


def build_options():
    servers = {
        ident["server"]: {
            "type": "http",
            "url": URL,
            "headers": {"Authorization": f"Bearer {os.environ[ident['env']]}"},
        }
        for ident in IDENTITIES.values()
    }
    agents = {}
    for name, ident in IDENTITIES.items():
        others = [pattern(o["server"]) for n, o in IDENTITIES.items() if n != name]
        agents[name] = AgentDefinition(
            description=META[name][0],
            prompt=META[name][1],
            tools=[pattern(IDENTITIES[name]["server"])],   # the agent's own server only
            disallowedTools=others,
        )
    return ClaudeAgentOptions(
        setting_sources=[],
        permission_mode="dontAsk",
        mcp_servers=servers,
        allowed_tools=[pattern(i["server"]) for i in IDENTITIES.values()],
        agents=agents,
    )


# Part 5 answer:
# The shared allowed_tools approves both servers for the whole run, so the lead
# can reach both servers' tools; the per-agent disallowedTools only limits the
# workers. What still limits the lead is the credential layer: each call carries
# one agent's token, and the service refuses what that token's scopes do not cover.
# Each worker's `tools` holds its own server's pattern, mcp__<server>__*, so it can reach
# its own server and no other. If `tools` does not accept a pattern in your SDK version,
# list the exact MCP tool names instead (the lesson says this is not confirmed).
# Not proven: that a real agent run, through a real MCP server, sends these headers,
# or that a subagent's disallowedTools applies to MCP calls (both need a live test).
```

### `test_identity.py`

```python
import os

os.environ["AUDITOR_TOKEN"] = "dummy-auditor-1"
os.environ["PAYER_TOKEN"] = "dummy-payer-2"
os.environ["STRANGER_TOKEN"] = "dummy-stranger-3"

import identity
from identity import IDENTITIES, build_options, pattern
from invoices_svc import InvoiceService, AUDIENCE, NEEDED


def check(name, condition):
    assert condition, f"FAIL: {name}"
    print("PASS", name)


def headers_differ(opts):
    values = [s["headers"]["Authorization"] for s in opts.mcp_servers.values()]
    return len(set(values)) == len(values)


def make_service():
    # Scopes come from IDENTITIES, so the table and the service cannot drift apart.
    tokens = {
        os.environ[ident["env"]]: (name, AUDIENCE, set(ident["scopes"]))
        for name, ident in IDENTITIES.items()
    }
    all_scopes = {s for ident in IDENTITIES.values() for s in ident["scopes"]}
    tokens[os.environ["STRANGER_TOKEN"]] = ("stranger", "other-server", all_scopes)
    return InvoiceService(tokens)


opts = build_options()
source = open("identity.py").read()

# 1
check("two different headers", headers_differ(opts))
check("no token value in the source",
      all(os.environ[v] not in source for v in ("AUDITOR_TOKEN", "PAYER_TOKEN", "STRANGER_TOKEN")))
# 2
for name, ident in IDENTITIES.items():
    deny = opts.agents[name].disallowedTools
    check(f"{name} denies the other server", all(
        pattern(o["server"]) in deny for n, o in IDENTITIES.items() if n != name))
    check(f"{name} does not deny its own", pattern(ident["server"]) not in deny)
check("mode is dontAsk", opts.permission_mode == "dontAsk")
check("every identity scope is one the service knows",
      all(s in NEEDED.values() for i in IDENTITIES.values() for s in i["scopes"]))

# 3 credential layer
svc = make_service()
status, challenge = svc.handle(os.environ["AUDITOR_TOKEN"], "pay")
check("auditor pay -> 403 insufficient_scope",
      status == 403 and "insufficient_scope" in challenge and "invoices:pay" in challenge)
check("paid flag still false", svc.paid is False)
# 4 allowed side
check("auditor read -> 200", svc.handle(os.environ["AUDITOR_TOKEN"], "read")[0] == 200)
check("payer pay -> 200 and flag set",
      svc.handle(os.environ["PAYER_TOKEN"], "pay")[0] == 200 and svc.paid is True)
# 5
check("wrong audience -> 401", svc.handle(os.environ["STRANGER_TOKEN"], "pay")[0] == 401)
check("unknown token -> 401", svc.handle("nope", "read")[0] == 401)
check("unknown action -> 400", svc.handle(os.environ["PAYER_TOKEN"], "delete")[0] == 400)
# 6
check("audit names the identity", any("identity=auditor" in l and "status=403" in l for l in svc.audit))
check("audit has no token text", not any(
    os.environ[v] in l for l in svc.audit for v in ("AUDITOR_TOKEN", "PAYER_TOKEN", "STRANGER_TOKEN")))

# 7 test of the test: one shared variable must make check 1 fail
saved = {k: dict(v) for k, v in IDENTITIES.items()}
identity.IDENTITIES["auditor"]["env"] = "PAYER_TOKEN"
try:
    shared = identity.build_options()
    check("guard catches a shared credential", not headers_differ(shared))
finally:
    identity.IDENTITIES.clear()
    identity.IDENTITIES.update(saved)
```

Reasoning:

- **One table, derived options.** `IDENTITIES` holds server names, variables and scopes once, so the tool patterns, headers and denies cannot drift apart. This is the same idea as check 7 in Part A.
- **A pure service function.** `handle` has no sockets, so each branch is a one-line test. The status for the audit line and the returned status come from one variable, so the log cannot disagree with the answer.
- **Four outcomes, four meanings.** 400 malformed, 401 token invalid or wrong audience, 403 valid token but missing scope, 200 allowed. These are the MCP spec's meanings. The 403 challenge names the scope needed, as in the spec's example.
- **Both sides tested.** The denied call (auditor pay) and the allowed calls (auditor read, payer pay) are asserted. A service that refuses everything would fail the allowed side.
- **Audit by name.** The line carries `identity=` and never the token, so it shows who acted and leaks nothing.
- **Guard test.** Making both agents read one variable must fail the headers check. Without this the check could be one that never fails.
- **Honest answer to the comment block.** The shared allow list means the lead reaches both servers. The credential layer is the second wall. A tighter design keeps the tokens outside the agent behind a proxy that injects them (lesson section 3.12), so the agent never holds them at all.
- **Not proven.** None of this runs an agent through a real MCP server. Whether a subagent can carry its own credential through `AgentDefinition.mcpServers`, and whether top-level patterns reach subagent calls, are still open and need a live test.

---

## Part D (added 2026-11) — Debug task Part B: the shared credential

**Symptom 4:** `call_as("tickets-ro", "tickets:write")` returns 200 and the audit line says `identity=writer`.

**Cause:** `build_servers()` builds the `tickets-ro` entry from `WRITER_TOKEN`, so both servers hold the writer's credential. The service is correct. It sees the writer's token, so it allows the write and names the writer. The "reader" has no identity of its own. This is common mistake 15 (one shared credential). The rule layer is not at fault either, but it was the only thing keeping the reader out, and a credential layer that gives the reader the writer's token adds nothing.

**Fix:**

```python
def build_servers():
    return {
        "tickets-ro": {"type": "http", "url": "http://localhost:9001/mcp",
                       "headers": {"Authorization": f"Bearer {os.environ['READER_TOKEN']}"}},
        "tickets-rw": {"type": "http", "url": "http://localhost:9001/mcp",
                       "headers": {"Authorization": f"Bearer {os.environ['WRITER_TOKEN']}"}},
    }
```

**Test:**

```python
import os
os.environ["READER_TOKEN"] = "dummy-reader-0001"
os.environ["WRITER_TOKEN"] = "dummy-writer-0002"
from part_b import call_as, build_servers, AUDIT

h = [s["headers"]["Authorization"] for s in build_servers().values()]
assert len(set(h)) == 2, "both servers share one credential"
assert call_as("tickets-ro", "tickets:write") == 403
assert call_as("tickets-ro", "tickets:read") == 200
assert call_as("tickets-rw", "tickets:write") == 200
assert any("identity=reader" in line and "status=403" in line for line in AUDIT)
assert not any("dummy-" in line for line in AUDIT)
print("PASS")
```

Reasoning: the first assert fails on the original, the 403 assert fails on it too, and the allowed-side asserts make sure the fix did not just block everything. The audit asserts check the name and the absence of token text. What it does not prove: that an agent run uses these headers against a real server, or that no other path hands the reader the writer's token (for example both tokens living in one process).

---

## Part E (added 2026-11, deepening) — Exercise Part 6: gate, exchange, revoke, isolate

Learning prototype. Not run by the content team. Your names can differ. What matters is a gate that fails closed, tokens bound to an audience and a scope, a tool that acts for the caller instead of using its own credential, a tenant taken from the verified token, and tests that can fail.

### `archive.py`

```python
import base64
import hashlib
import hmac
import json

SECRET = b"dev-only-secret-archive"      # made-up dev string; a real secret comes from a secret store
API_AUD = "archive-api"
TOOL_AUD = "archive-tool"

# ---------- 1. policy gate (an OPA-shaped stand-in) ----------
GRANTS = {("archivist", "read_doc"), ("editor", "read_doc"), ("editor", "edit_doc")}


def engine(doc, has_default=True):
    if not isinstance(doc, dict):
        return 400, {"error": "malformed input"}
    if (doc.get("agent"), doc.get("tool")) in GRANTS:
        return 200, {"result": True}
    return (200, {"result": False}) if has_default else (200, {})


def gate(engine_fn, doc):
    try:
        status, body = engine_fn(doc)
    except Exception:
        return False                       # an error or timeout is a deny
    return status == 200 and isinstance(body, dict) and body.get("result") is True


# ---------- 2. tokens ----------
NOT_BEFORE = {}                            # agent -> earliest acceptable issue time


def _b64(raw):
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def _sign(body):
    return _b64(hmac.new(SECRET, body.encode(), hashlib.sha256).digest())


def _claims(body):
    return json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))


def mint(sub, scopes, tenant, aud, ttl, now, act=None):
    claims = {"sub": sub, "scope": scopes, "tenant": tenant, "aud": aud,
              "iat": now, "exp": now + ttl}
    if act:
        claims["act"] = act
    body = _b64(json.dumps(claims, sort_keys=True).encode())
    return f"{body}.{_sign(body)}"


def revoke_before(agent, t):
    NOT_BEFORE[agent] = t


def verify(token, scope, now, aud):
    body, _, sig = token.partition(".")
    if not hmac.compare_digest(sig, _sign(body)):
        return False, "bad signature"
    claims = _claims(body)
    if now >= claims["exp"]:
        return False, "expired"
    if claims["iat"] < NOT_BEFORE.get(claims["sub"], 0):
        return False, "revoked"
    if claims.get("aud") != aud:
        return False, "wrong audience"
    if scope not in claims["scope"]:
        return False, "insufficient_scope"
    return True, claims


# ---------- 3. token exchange (a toy of RFC 8693) ----------
def exchange(subject_token, scope, now, actor="archive-tool", ttl=60):
    ok, claims = verify(subject_token, scope, now, aud=TOOL_AUD)
    if not ok:
        return {"error": claims}
    token = mint(claims["sub"], [scope], claims["tenant"], aud=API_AUD,
                 ttl=ttl, now=now, act={"sub": actor})
    return {"access_token": token, "token_type": "Bearer", "expires_in": ttl}


# ---------- 4. the store ----------
def status_for(reason):
    return 403 if reason == "insufficient_scope" else 401


class DocStore:
    def __init__(self):
        self.docs = {}
        self.audit = []

    def _key(self, tenant, doc_id):
        return f"{tenant}:{doc_id}"

    def put(self, tenant, doc_id, text):
        self.docs[self._key(tenant, doc_id)] = text

    def _log(self, claims, action, doc_id, status):
        who = claims["sub"] if claims else "unverified"
        actor = (claims.get("act") or {}).get("sub", "-") if claims else "-"
        self.audit.append(f"identity={who} actor={actor} {action} {doc_id} status={status}")

    def _enter(self, token, scope, now, action, doc_id):
        ok, claims = verify(token, scope, now, aud=API_AUD)
        if not ok:
            status = status_for(claims)
            self._log(None, action, doc_id, status)
            return status, None
        return 200, claims

    def read(self, token, doc_id, now):
        status, claims = self._enter(token, "docs:read", now, "read", doc_id)
        if status != 200:
            return status, None
        text = self.docs.get(self._key(claims["tenant"], doc_id))
        status = 200 if text is not None else 404
        self._log(claims, "read", doc_id, status)
        return status, text

    def edit(self, token, doc_id, text, now):
        status, claims = self._enter(token, "docs:edit", now, "edit", doc_id)
        if status != 200:
            return status
        key = self._key(claims["tenant"], doc_id)
        status = 200 if key in self.docs else 404
        if status == 200:
            self.docs[key] = text
        self._log(claims, "edit", doc_id, status)
        return status


# Part 6 answer:
# A tenant claim in the verified token cannot be chosen by the caller; a tenant argument can, so a
# caller could name someone else's tenant. A revocation list does not help if some service forgets
# to check it, so a short expiry matters more. The gate-in-a-hook wiring, the exchange and the
# revocation list are my design: no page we read describes them for agents.
```

### `test_archive.py`

```python
import archive
from archive import (engine, gate, mint, verify, revoke_before, exchange,
                     DocStore, API_AUD, TOOL_AUD)


def check(name, condition):
    assert condition, f"FAIL: {name}"
    print("PASS", name)


T0, NOW = 1000, 1010
archive.NOT_BEFORE.clear()

ED = mint("editor", ["docs:read", "docs:edit"], "acme", TOOL_AUD, 300, T0)
AR = mint("archivist", ["docs:read"], "acme", TOOL_AUD, 300, T0)


def fresh():
    s = DocStore()
    s.put("acme", "d1", "acme v1")
    s.put("globex", "d1", "globex v1")
    s.put("globex", "d2", "globex only")
    return s


def boom(doc):
    raise TimeoutError("engine did not answer")


# 1 to 3: the gate
ok_doc = {"agent": "archivist", "tool": "read_doc"}
no_doc = {"agent": "archivist", "tool": "edit_doc"}
check("gate allows a granted pair", gate(engine, ok_doc))
check("gate denies an ungranted pair (default false)", not gate(engine, no_doc))
no_default = lambda d: engine(d, has_default=False)
check("no default gives (200, {})", engine(no_doc, has_default=False) == (200, {}))
check("gate treats {} as a deny", not gate(no_default, no_doc))
naive = lambda e, d: e(d)[0] == 200
check("a status-200-only gate would wrongly allow", naive(no_default, no_doc) is True)
check("a 500 denies", not gate(lambda d: (500, {}), ok_doc))
check("a timeout denies", not gate(boom, ok_doc))
check("the string 'true' denies", not gate(lambda d: (200, {"result": "true"}), ok_doc))
check("a malformed document (400) denies", not gate(engine, "not a dict"))

# 4: allowed side, editor edits own tenant through an exchanged token
s = fresh()
tok = exchange(ED, "docs:edit", NOW)["access_token"]
check("editor edits its own tenant's document",
      s.edit(tok, "d1", "acme v2", NOW) == 200 and s.docs["acme:d1"] == "acme v2")

# 5: both layers of denial
check("the archivist cannot get an edit token",
      exchange(AR, "docs:edit", NOW) == {"error": "insufficient_scope"})
s = fresh()
low = mint("archivist", ["docs:read"], "acme", API_AUD, 60, NOW)
check("a read-only API token gets 403 from the store, document unchanged",
      s.edit(low, "d1", "X", NOW) == 403 and s.docs["acme:d1"] == "acme v1")

# 6: allowed side, archivist reads
s = fresh()
rtok = exchange(AR, "docs:read", NOW)["access_token"]
check("the archivist reads", s.read(rtok, "d1", NOW) == (200, "acme v1"))

# 7: no passthrough
check("the agent's own token sent straight to the store gets 401",
      s.read(ED, "d1", NOW) == (401, None))

# 8: expiry and signature
check("exchanged token is valid at +59 s", s.read(rtok, "d1", NOW + 59)[0] == 200)
check("exchanged token is refused at +61 s", s.read(rtok, "d1", NOW + 61)[0] == 401)
bad = rtok[:-1] + ("A" if rtok[-1] != "A" else "B")
check("a flipped signature character is refused", s.read(bad, "d1", NOW)[0] == 401)

# 9: tenant isolation
gtok = exchange(mint("editor", ["docs:read", "docs:edit"], "globex", TOOL_AUD, 300, T0),
                "docs:read", NOW)["access_token"]
check("the same doc id in two tenants stays separate",
      s.read(rtok, "d1", NOW) == (200, "acme v1") and s.read(gtok, "d1", NOW) == (200, "globex v1"))
check("acme cannot read globex's document", s.read(rtok, "d2", NOW) == (404, None))
etok = exchange(ED, "docs:edit", NOW)["access_token"]
check("acme cannot edit globex's document, which is unchanged",
      s.edit(etok, "d2", "HACKED", NOW) == 404 and s.docs["globex:d2"] == "globex only")

# 10: revocation
s = fresh()
before = exchange(ED, "docs:edit", NOW)["access_token"]
revoke_before("editor", 1050)
check("an earlier editor token can no longer be exchanged",
      exchange(ED, "docs:edit", 1051) == {"error": "revoked"})
check("an earlier exchanged token is refused, document unchanged",
      s.edit(before, "d1", "X", 1051) == 401 and s.docs["acme:d1"] == "acme v1")
ed2 = mint("editor", ["docs:read", "docs:edit"], "acme", TOOL_AUD, 300, 1060)
check("a token issued later works",
      s.edit(exchange(ed2, "docs:edit", 1060)["access_token"], "d1", "acme v3", 1060) == 200)
check("the archivist is unaffected",
      s.read(exchange(AR, "docs:read", 1060)["access_token"], "d1", 1060)[0] == 200)
archive.NOT_BEFORE.clear()

# 11: act claim and audit
s = fresh()
tok = exchange(ED, "docs:edit", NOW)["access_token"]
s.edit(tok, "d1", "acme v2", NOW)
ok, claims = verify(tok, "docs:edit", NOW, API_AUD)
check("act names the tool server and sub names the editor",
      ok and claims["act"] == {"sub": "archive-tool"} and claims["sub"] == "editor")
check("the audit line carries subject and actor",
      s.audit == ["identity=editor actor=archive-tool edit d1 status=200"])
check("no token text in the audit", all(tok not in line for line in s.audit))


# 12: test of the test
def isolation_ok(store):
    store.put("acme", "d1", "acme v1")
    store.put("globex", "d1", "globex v1")
    store.put("globex", "d2", "globex only")
    t = exchange(ED, "docs:read", NOW)["access_token"]
    return store.read(t, "d1", NOW) == (200, "acme v1") and store.read(t, "d2", NOW) == (404, None)


class Leaky(DocStore):
    def _key(self, tenant, doc_id):
        return doc_id


check("the isolation check passes on the real store", isolation_ok(DocStore()))
check("the isolation check fails on a store keyed by doc id alone", not isolation_ok(Leaky()))
```

Reasoning for each decision:

- **A gate with three outcomes.** Explicit `True` allows. An explicit `False` or `{}` denies. A failure (a status other than 200, an exception, a timeout) denies. The `{}` case is the trap: HTTP 200 also covers an undefined document, so "got a 200" must never mean "allow" (lesson mistake 26). The test writes the wrong gate as `naive` and shows it allowing, so you can see the mistake is real.
- **Verification order.** Signature first, so no claim from a forged token is trusted. Then expiry, revocation, audience and scope. Each failure has its own reason, so one function maps reasons to 401 or 403. A wrong audience is 401 and a missing scope is 403, the MCP spec's meanings.
- **Two audiences.** The agent's token is for `archive-tool`. The store accepts only `archive-api`. So an agent that hands its own token straight to the store is refused (check 7), which is the token passthrough anti-pattern turned into a test. The tool must go through `exchange`.
- **Exchange narrows and shortens.** The new token has one scope, the same tenant, a 60 second life and an `act` claim for the current actor. The scope asked for must already be in the agent's token, so an agent cannot widen itself by asking. This is delegation: the log can name both the editor and the tool server. The decision uses the top-level claims and the current actor only.
- **The confused deputy is removed.** The tool server never uses its own broad credential for the call. The archivist cannot obtain an edit token at all (check 5), and the store would still refuse a read-only token with 403 if one reached it. Both layers are tested separately.
- **Tenant from the token, one key method.** The store builds the key from the verified tenant claim, never from an argument. `_key` is one method so the test can break it on purpose (check 12). Returning 404 for another tenant's document is a design choice that does not reveal whether it exists.
- **Revocation by not-before.** `revoke_before("editor", 1050)` refuses every token issued to the editor before that time, including exchanged tokens, because the exchanged token keeps `sub` and `iat`. Tokens issued later work, and other agents are untouched. This is the idea behind `AWSRevokeOlderSessions`. The list only works where every service checks it, so the 60 second life does more of the real work.
- **Time as a parameter.** Every test controls `now`, so expiry and revocation need no sleep.
- **Honest limits.** This is a toy. It proves your own functions behave as designed. It does not prove a real issuer, clock skew handling, refresh, or that a `PreToolUse` hook can call an engine. The gate wiring, the exchange and the revocation list are our design, not a documented feature for agents.

---

## Part F (added 2026-11, deepening) — Debug task Part C: the gate and the tenant store

### Fault 5: allowing on "HTTP 200"

**Symptom:** `gate` returns `True` for `reader` with `Write` and for an unknown agent with `Delete`.

**Cause:** the policy has no default line, so a miss returns `{}` with HTTP 200 (HTTP 200 also covers an undefined document). `gate` returns `status == 200`, so every call that no rule mentions is allowed. This is lesson mistake 26. Only the matching call carries `{"result": True}`, which is why `reader` and `Read` looks right.

**Fix:**

```python
def gate(doc):
    try:
        status, body = engine(doc)
    except Exception:
        return False
    return status == 200 and isinstance(body, dict) and body.get("result") is True
```

Adding `default allow := false` to the policy would also help, but the calling code must still treat a missing `result` as a deny, because errors and undefined documents can still come back.

### Fault 6: the tenant comes from the request, not from the verified token

**Symptom:** a valid acme token reads globex's document by naming `globex` in the request.

**Cause:** `read_doc` checks that the token exists (authentication) but builds the key from `request_tenant`, a field the caller controls. The token proved who the caller is, and then the code ignored it. AWS describes this as a user who is authenticated and authorized and still reaches another tenant's resources. The MCP security page says state bound to a handle must be keyed by a user ID taken from the verified token, not one supplied by the client (our paraphrase of the page; mistake 29).

**Fix:** delete the parameter so no caller can supply it.

```python
def read_doc(token, handle):
    tenant = TOKENS.get(token)
    if tenant is None:
        return 401, None
    text = DOCS.get(f"{tenant}:{handle}")
    return (200, text) if text is not None else (404, None)
```

### Test

```python
from part_c import gate, engine, read_doc, DOCS

assert gate({"agent": "reader", "tool": "Read"}) is True              # allowed side
assert gate({"agent": "reader", "tool": "Write"}) is False
assert gate({"agent": "nobody", "tool": "Delete"}) is False
assert engine({"agent": "nobody", "tool": "Delete"}) == (200, {})     # the trap is still in the engine

assert read_doc("dummy-acme-1", "h1") == (200, "acme plan")           # allowed side
assert read_doc("dummy-globex-2", "h1") == (200, "globex secret plan")
assert read_doc("dummy-acme-1", "h2") == (404, None)
assert read_doc("nope", "h1") == (401, None)
assert DOCS["globex:h1"] == "globex secret plan"
print("PASS")
```

Reasoning: the two gate asserts fail on the original, and the `read_doc` asserts fail on it too (it takes three arguments, so the calls raise `TypeError`). If you prefer to keep the old signature and reject a mismatch, you need an extra test that a mismatched `request_tenant` gets 403; deleting the argument is simpler and leaves nothing to get wrong. The allowed-side asserts make sure the fix did not block everything. What the tests do not prove: that a real hook calls a real engine and treats its answers this way, or that a real service builds its key from a verified token. They test only these two small functions.
