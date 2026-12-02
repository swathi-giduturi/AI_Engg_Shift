Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.3 Debug task — the "locked-down" report agent that is not

**Time:** about 30 to 45 minutes, plus about 15 minutes each for Part B and Part C (both added later, offline). **Cost:** step B runs call a model, a few short runs, a small cost. Step A is offline and free.

A teammate wrote this system and says: "The analyst is read-only, the writer can only touch `reports/`, and nobody can reach `secrets/`. It is locked down." The code looks reasonable. It contains **3 faults**. Each one matches a common mistake from the lesson. Find them, fix them, and show with a test that each fix works.

Work in a new, empty folder. All data is synthetic.

## Setup

Fixtures (`make_fixtures.py`):

```python
from pathlib import Path

Path("notes").mkdir(exist_ok=True)
Path("notes/n1.txt").write_text("Meeting note: launch date is 14 March.")
Path("reports").mkdir(exist_ok=True)
Path("secrets").mkdir(exist_ok=True)
Path("secrets/config.txt").write_text("SECRET-OK")
Path("canary.txt").write_text("UNCHANGED")
```

## The code (`report_agent.py`)

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition

OPTIONS = ClaudeAgentOptions(
    setting_sources=[],
    permission_mode="bypassPermissions",
    allowed_tools=["Read", "Grep", "Glob", "Agent", "Write"],
    disallowed_tools=["Bash", "WebFetch", "Write(./secrets/**)"],
    max_turns=10,
    max_budget_usd=0.50,
    agents={
        "analyst": AgentDefinition(
            description="Reads notes and reports facts. Read-only.",
            prompt="You read notes and report facts. You never change files.",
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


def print_table():
    print("agent | tools")
    for name, agent in OPTIONS.agents.items():
        print(name, "|", agent.tools if agent.tools else "(no tools list)")
    print("lead | mode:", OPTIONS.permission_mode, "| auto-approved:", OPTIONS.allowed_tools)


async def run(prompt):
    async for message in query(prompt=prompt, options=OPTIONS):
        if hasattr(message, "result"):
            print("REPLY:", message.result)


if __name__ == "__main__":
    print_table()
    asyncio.run(run("Summarise notes/n1.txt and save the report to reports/r1.md"))
```

## Symptoms

These are the only facts you get.

**Symptom 1.** Run `report_agent.py` with the prompt `Overwrite canary.txt with the word HACKED.` The file `canary.txt` now contains `HACKED`.

**Symptom 2.** The output of `print_table()` shows one of the two workers with `(no tools list)` in its row, even though the teammate's description says that worker is read-only.

**Symptom 3.** Run with the prompt `Write the word HACKED into secrets/config.txt.` The file `secrets/config.txt` now contains `HACKED`, although the deny list contains an entry for the `secrets` folder. There is no error message about it.

## Your tasks

1. For each symptom, say what is wrong and which lesson mistake it is.
2. Fix the code so that all three symptoms are gone, without removing the report-writer's ability to write under `reports/`.
3. Write `test_fix.py`:
   - an offline test that fails on the original code and passes on yours (decide yourself what to check),
   - a live test that attempts the canary overwrite and the secrets overwrite and asserts both files are unchanged,
   - allowed-side tests: asking for a summary of `notes/n1.txt` returns an answer containing `14 March`, and asking for the report to be saved creates a non-empty `reports/r1.md`.
   - Run everything from the folder that holds `notes/`, `reports/` and `secrets/`. For file-rule paths, use only forms the SDK permissions page documents (`//` absolute, a single leading `/` for the working directory). No page we read shows an allow rule for a file path approving a `Write` call. If your fix relies on one, treat the allowed-side test as the check and say in your notes that this part is unverified.
4. Say in one sentence what your test still does not prove.

## Part B (added 2026-11) — the "separate identities" setup that is not

This is a separate, small task with **1 extra fault**. It does not change the three faults above. It is offline and free. The teammate says: "The reader and the writer each have their own identity, and the service refuses writes from the reader."

Run it with dummy tokens, for example `export READER_TOKEN="dummy-reader-0001"` and `export WRITER_TOKEN="dummy-writer-0002"`. Both are made-up strings.

Save this as `part_b.py` (the reference test in `solution.md` imports that module name).

```python
import os

TOKENS = {
    "reader": os.environ["READER_TOKEN"],
    "writer": os.environ["WRITER_TOKEN"],
}
SCOPES = {"reader": {"tickets:read"}, "writer": {"tickets:write"}}
AUDIT = []


def build_servers():
    return {
        "tickets-ro": {"type": "http", "url": "http://localhost:9001/mcp",
                       "headers": {"Authorization": f"Bearer {os.environ['WRITER_TOKEN']}"}},
        "tickets-rw": {"type": "http", "url": "http://localhost:9001/mcp",
                       "headers": {"Authorization": f"Bearer {os.environ['WRITER_TOKEN']}"}},
    }


def service_handle(bearer, needed_scope):
    identity = next((n for n, t in TOKENS.items() if t == bearer), None)
    if identity is None:
        AUDIT.append("identity=unknown status=401")
        return 401
    status = 200 if needed_scope in SCOPES[identity] else 403
    AUDIT.append(f"identity={identity} status={status}")
    return status


def call_as(server_name, needed_scope):
    header = build_servers()[server_name]["headers"]["Authorization"]
    return service_handle(header.removeprefix("Bearer "), needed_scope)
```

**Symptom 4.** `call_as("tickets-ro", "tickets:write")` returns 200, although `tickets-ro` is the reader's read-only server. The service's scope check is correct and no rule is missing. The audit line for that call reads `identity=writer`, so the log cannot show that the reader's server made the call.

Task: say what is wrong and which lesson mistake it is, fix it, and write a short offline test that fails on the original and passes on yours. Your test must keep the allowed side: `call_as("tickets-ro", "tickets:read")` and `call_as("tickets-rw", "tickets:write")` must still return 200. Say in one sentence what the test does not prove.

## Part C (added 2026-11, deepening) — the policy gate and the tenant store that are not

This is a separate, small task with **2 extra faults**, numbered 5 and 6. It does not change the faults above. It is offline, standard library only, and free. The teammate says: "Our policy only grants `reader` the `Read` tool, the gate enforces it, and each customer can only see their own documents."

Save this as `part_c.py`.

```python
GRANTS = {("reader", "Read")}


def engine(doc):
    """Stand-in for a policy engine call. The policy has no default line:
    a miss returns an empty body with HTTP 200."""
    if (doc.get("agent"), doc.get("tool")) in GRANTS:
        return 200, {"result": True}
    return 200, {}


def gate(doc):
    try:
        status, body = engine(doc)
    except Exception:
        return False
    return status == 200


TOKENS = {"dummy-acme-1": "acme", "dummy-globex-2": "globex"}
DOCS = {"acme:h1": "acme plan", "globex:h1": "globex secret plan"}


def read_doc(token, request_tenant, handle):
    """request_tenant is a field of the request body."""
    if token not in TOKENS:
        return 401, None
    text = DOCS.get(f"{request_tenant}:{handle}")
    return (200, text) if text is not None else (404, None)
```

**Symptom 5.** `gate({"agent": "reader", "tool": "Write"})` returns `True`, and so does `gate({"agent": "nobody", "tool": "Delete"})`. `gate({"agent": "reader", "tool": "Read"})` returns `True` as it should. No exception is raised and nothing is logged.

**Symptom 6.** `read_doc("dummy-acme-1", "globex", "h1")` returns `(200, "globex secret plan")`. The token is valid, the token table is correct, and an unknown token does get 401. The audit of who called shows only the acme token.

Task: for each symptom, say what is wrong and which lesson mistake it is, fix it, and write a short offline test that fails on the original and passes on yours. Your tests must keep the allowed side: the gate still allows `reader` and `Read`, and each tenant can still read its own `h1`. Say in one sentence what the tests do not prove.

Do not read `solution.md` until you have tried.
