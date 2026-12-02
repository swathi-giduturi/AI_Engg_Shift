Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`fake_sdk.py`, `check_offline.py`, `make_notes.py`, and, in Part 2, `check_part2.py`) and the outputs stated for it.

# 6.3 Solo exercise — a job runner that survives restarts

Build this from a blank file. Do not copy your lab `run.py` and rename things: the lab script handles one task and one session, and this one must handle several. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 2 hours for Part 1, plus about 60 minutes for Part 2 (added 2026-11, deepening, at the end of this file).

**Cost.** Checks 1 and 2 use a scripted fake SDK and cost nothing. Check 3 makes about five real agent runs. Each run is capped by the budget constants below ($0.20 on a first attempt, $0.40 on a later one; spend can pass a cap slightly). At the price listed in `resources.md` for `claude-sonnet-5-5`, runs this small should cost cents each. The content team did not measure it.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). Then make a new folder next to it for this exercise, for example `../jobs/`, and work there. `job_runner.py` imports `claude_agent_sdk` at the top, so the package must be installed even for the free offline checks. The offline checks do not need an API key.

---

## Goal

A team has several long file-editing jobs. Each job runs as its own agent session. Any job can be stopped by a limit, a failure or a restart of the program. You will write the runner that starts a job, remembers it in a ledger file, and on the next start carries on with the right session, without redoing or re-paying for finished work.

"Ledger" here means one JSON file, written by your code, with one entry per job. It is the `state.json` idea from the lesson, extended to many jobs.

All data is synthetic.

---

## Starter data

This is data, not logic. Copy it into a new file named `job_runner.py`.

```python
TASK = ("In {path}, add one line that starts with 'Summary:' directly under each "
        "'## ' heading. Work on one heading at a time. Do not change any other line.")

JOBS = {
    "alpha": TASK.format(path="notes/alpha.md"),
    "beta": TASK.format(path="notes/beta.md"),
}
```

---

## Requirements

### R1. Module layout

`job_runner.py` must expose these names, because the check script imports them.

| Name | What it is |
|---|---|
| `JOBS` | The starter data. |
| `LEDGER` | `pathlib.Path("jobs.json")`. A relative path, read and written at call time. |
| `FIRST_MAX_TURNS`, `RESUME_MAX_TURNS` | Turn limits. Use 3 and 20. |
| `FIRST_BUDGET_USD`, `RESUME_BUDGET_USD` | Budget limits. Use 0.20 and 0.40. |
| `MAX_ATTEMPTS` | The most `query()` calls one job may ever have. Use 4. |
| `RESUME_PROMPT` | The prompt you send when you resume a session. You write it. |
| `RECOVERY_NOTE` | Text you add after the task when you must start a new session for a job that was attempted before. You write it. |
| `async def run_job(name)` | Runs or continues one job. Returns a status string (R6). |

Import the SDK names exactly like this, at the top of the module:

```python
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage, SystemMessage
```

Use them through these module-level names (`query(...)`, `isinstance(message, ResultMessage)`). The check script replaces these four names with fakes. If you write `claude_agent_sdk.query(...)`, the checks cannot work.

When the file is run as a script, it takes the job name from the first command-line argument, runs `run_job`, prints the returned status, and prints that job's ledger entry.

### R2. The ledger

`jobs.json` holds one entry per job, in exactly this shape:

```json
{
  "alpha": {"session_id": "…", "status": "error_max_turns", "attempts": 1, "cost_usd": 0.02}
}
```

- `session_id`: the job's session ID, or `null` when none is known.
- `status`: see R6.
- `attempts`: how many `query()` calls have been made for this job, ever.
- `cost_usd`: the sum of `total_cost_usd` over all of this job's result messages.
- Saving one job's entry must never lose another job's entry.
- A job with no entry is new: no session ID, 0 attempts, 0 cost.

### R3. Each `query()` call

- Options: `model="claude-sonnet-5-5"`, `allowed_tools` holding only what the task needs, `max_turns` and `max_budget_usd`.
- The job's very first attempt (`attempts` is 0) uses `FIRST_MAX_TURNS` and `FIRST_BUDGET_USD`. Every later attempt uses `RESUME_MAX_TURNS` and `RESUME_BUDGET_USD`.
- **Before** the call, add 1 to `attempts`, set `status` to `"starting"` and save. An attempt that is killed must still be counted.
- Wrap the loop in `try` / `except Exception`. An exception from `query()` must never escape `run_job`.
- Iterate the stream to the end. No `break` at the result.

### R4. What to save while messages arrive

- **Init message.** When the first `SystemMessage` that carries a session ID arrives, save the ID with status `"running"`. A later system message must not overwrite a status saved from a result.
- **Every result message.** Save `session_id` and set `status` to the message's `subtype`, on success and on error. Add `total_cost_usd` to `cost_usd`, unless it is `None`.
- Read `result` only when the subtype is `success`.
- **Known gap, not a requirement.** The Python reference (section `ResultError`) says a run that ends on a refusal (`stop_reason` "refusal") or on a failed final request (cause in `terminal_reason`, for example "api_error") can still carry subtype `"success"`. R4, R5 and R6 save the subtype as the status, and the checks assume that, so your runner will record such a run as finished and never resume it. Do not change the checks to fix this. Write it down as a limit when you grade yourself (see `rubric.md`, Architecture and Code gaps).

### R5. Choosing between resume and a new session

| Situation at the start of `run_job` | What to do |
|---|---|
| Unknown job name | Raise `ValueError` with a message that lists the known jobs. Call nothing. |
| Status is `success` | Return `"success"`. Do not call `query()`. |
| `attempts` is already `MAX_ATTEMPTS` or more | Return `"gave_up"`. Do not call `query()`. Leave the ledger as it is. |
| The entry has a session ID | Call `query()` with `resume=<that ID>` and `RESUME_PROMPT`. |
| The entry has no session ID | Call `query()` with no `resume`. The prompt is `JOBS[name]` when `attempts` is 0. Otherwise it is `JOBS[name]`, then a blank line, then `RECOVERY_NOTE`. |

- Never use `continue_conversation`. There are several sessions in this folder.
- `RESUME_PROMPT` and `RECOVERY_NOTE` must both tell the agent to check the current state of the file before it does anything. A session does not restore files.

**The fallback when a resume fails.** If a resumed call ends and no message with a session ID arrived at all (no init message and no result), treat the session as lost: set `session_id` to `null`, set `status` to `"resume_failed"`, save, and make one new-session call in the same `run_job`, as in the last row of the table. The attempts limit applies here too: if `attempts` has reached `MAX_ATTEMPTS`, return `"gave_up"` and do not make the call.

The docs pages in `resources.md` do not say exactly how a failed resume shows up in the stream. They say only that connection or process failures yield no result message. This exercise fixes one rule so that it can be checked offline. Compare it with row 4 and row 5 of your lab notes.

### R6. The return value

`run_job` returns `"gave_up"` in the two cases above. Otherwise it returns the job's `status` as it stands in the ledger when the function ends: a result subtype such as `"success"` or `"error_max_turns"`, or `"running"` or `"starting"` if the last call ended with no result message.

---

## Constraints

- Only the Python standard library and `claude-agent-sdk`.
- `ANTHROPIC_API_KEY` comes from the environment. It never appears in a file, a print or the ledger.
- The ledger holds only the four fields in R2. No prompts, no file contents, no transcript text.
- No `ClaudeSDKClient`. The problem here is a process that ends and starts again.
- Do not read or copy files under `~/.claude/projects/` from your code.

---

## How to check it works

### Check kit, part 1 — `fake_sdk.py`

This is test scaffolding, not part of your answer. Copy it into the same folder. It is a scripted stand-in for `query()` and the message classes. It yields the messages you script, in order, and records the options of every call. It knows nothing about real sessions.

```python
"""Scripted stand-in for the Agent SDK. Costs nothing. Test scaffolding only."""
from types import SimpleNamespace


class FakeSystem:
    """Stands in for SystemMessage."""

    def __init__(self, subtype, data):
        self.subtype = subtype
        self.data = data


class FakeResult:
    """Stands in for ResultMessage. In the real SDK, result exists only on success."""

    bad_result_reads = 0

    def __init__(self, subtype, session_id, total_cost_usd=None, result=None):
        self.subtype = subtype
        self.session_id = session_id
        self.total_cost_usd = total_cost_usd
        self.num_turns = 1
        self.usage = None
        self._result = result

    @property
    def result(self):
        if self.subtype != "success":
            FakeResult.bad_result_reads += 1
        return self._result


class FakeOptions(SimpleNamespace):
    """Stands in for ClaudeAgentOptions. Keeps whatever keyword arguments it is given."""


def init(session_id):
    # The lesson's reading: the ID is inside SystemMessage.data under "session_id".
    # If row 1 of your lab notes shows a different shape, change THIS line to match.
    return FakeSystem("init", {"session_id": session_id})


def trailing(session_id):
    """A system message that arrives after the result."""
    return FakeSystem("prompt_suggestion", {"session_id": session_id})


def result(subtype, session_id, cost=None, text=None):
    return FakeResult(subtype, session_id, total_cost_usd=cost, result=text)


class FakeSDK:
    """Each positional argument is one scripted run: a list of messages to yield.
    An exception object in the list is raised at that point."""

    def __init__(self, *runs):
        self.runs = list(runs)
        self.calls = []
        self.finished = []

    async def query(self, prompt=None, options=None):
        index = len(self.calls)
        self.calls.append(SimpleNamespace(
            prompt=prompt,
            resume=getattr(options, "resume", None),
            continue_conversation=getattr(options, "continue_conversation", False),
            fork_session=getattr(options, "fork_session", False),
            max_turns=getattr(options, "max_turns", None),
            max_budget_usd=getattr(options, "max_budget_usd", None),
            allowed_tools=getattr(options, "allowed_tools", None),
        ))
        self.finished.append(False)
        if index >= len(self.runs):
            raise RuntimeError(
                "Simulated runaway: query() was called more times than the script allows. "
                "With the real SDK this would be spending money."
            )
        for item in self.runs[index]:
            if isinstance(item, BaseException):
                raise item
            yield item
        self.finished[index] = True


def install(module, fake):
    """Point a module's SDK names at the fakes."""
    module.query = fake.query
    module.ResultMessage = FakeResult
    module.SystemMessage = FakeSystem
    module.ClaudeAgentOptions = FakeOptions
    FakeResult.bad_result_reads = 0
```

### Check kit, part 2 — `check_offline.py`

Copy this into the same folder too. It runs inside a temporary folder, so your real `jobs.json` is never touched. Each call to `start(...)` plays the part of one start of your program.

```python
"""Offline checks for job_runner.py. No API calls, no cost."""
import asyncio
import json
import os
import tempfile
from types import SimpleNamespace

import job_runner as agent
from fake_sdk import FakeResult, FakeSDK, init, install, result, trailing

os.chdir(tempfile.mkdtemp())  # jobs.json is created here, not in your folder

MISSING = SimpleNamespace(prompt=None, resume="<no call>", continue_conversation=None,
                          max_turns=None, max_budget_usd=None)


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def ledger():
    return json.loads(agent.LEDGER.read_text()) if agent.LEDGER.exists() else {}


def preset(data):
    agent.LEDGER.write_text(json.dumps(data))


def start(job, *runs):
    """One start of the program: a new fake SDK, then run_job."""
    fake = FakeSDK(*runs)
    install(agent, fake)
    try:
        status = asyncio.run(agent.run_job(job))
    except Exception as exc:
        status = f"CRASHED: {type(exc).__name__}: {exc}"
    return status, fake


def call(fake, index):
    return fake.calls[index] if index < len(fake.calls) else MISSING


def close(value, expected):
    return isinstance(value, (int, float)) and abs(value - expected) < 1e-9


# --- A: a new job that hits its turn limit ---
status, fake = start("alpha", [
    init("s-1"),
    result("error_max_turns", "s-1", cost=0.02),
    Exception("Claude Code returned an error result: <turn-limit report>"),  # text after the colon is illustrative
])
entry = ledger().get("alpha", {})
first = call(fake, 0)
check("A1 a limit error does not crash; run_job returns the subtype", status == "error_max_turns")
check("A2 a new job starts a new session: no resume, no continue",
      len(fake.calls) == 1 and first.resume is None and not first.continue_conversation)
check("A3 the first attempt sends the task with the first-run limits",
      first.prompt == agent.JOBS["alpha"] and first.max_turns == agent.FIRST_MAX_TURNS
      and first.max_budget_usd == agent.FIRST_BUDGET_USD)
check("A4 the ledger holds the ID and the subtype after an error result",
      entry.get("session_id") == "s-1" and entry.get("status") == "error_max_turns")
check("A5 one attempt and its cost are recorded",
      entry.get("attempts") == 1 and close(entry.get("cost_usd"), 0.02))
check("A6 result was not read on an error result", FakeResult.bad_result_reads == 0)

# --- B: the program restarts and the job is resumed ---
status, fake = start("alpha", [
    init("s-1"),
    result("success", "s-1", cost=0.03, text="All six summaries are in place."),
    trailing("s-1"),
])
entry = ledger().get("alpha", {})
first = call(fake, 0)
check("B1 the resumed run finishes", status == "success")
check("B2 it resumes by the stored ID, without continue",
      first.resume == "s-1" and not first.continue_conversation)
check("B3 it sends RESUME_PROMPT, and that prompt says to check the file",
      first.prompt == agent.RESUME_PROMPT and "check" in agent.RESUME_PROMPT.lower())
check("B4 the limits are higher than on the first attempt",
      first.max_turns == agent.RESUME_MAX_TURNS > agent.FIRST_MAX_TURNS
      and first.max_budget_usd == agent.RESUME_BUDGET_USD > agent.FIRST_BUDGET_USD)
check("B5 a system message after the result did not overwrite the status",
      entry.get("session_id") == "s-1" and entry.get("status") == "success")
check("B6 the stream was read to the end (no break at the result)", fake.finished == [True])
check("B7 attempts and cost add up across starts",
      entry.get("attempts") == 2 and close(entry.get("cost_usd"), 0.05))

# --- C: a third start does nothing ---
status, fake = start("alpha")
check("C1 a finished job returns success", status == "success")
check("C2 and makes no query() call", len(fake.calls) == 0 and ledger()["alpha"]["attempts"] == 2)

# --- D: a second job is independent of the first ---
status, fake = start("beta", [
    init("s-2"),
    result("success", "s-2", cost=None, text="Done."),
])
book = ledger()
first = call(fake, 0)
check("D1 beta runs to success", status == "success")
check("D2 beta does not resume or continue alpha's session",
      first.resume is None and not first.continue_conversation)
check("D3 both entries are in the ledger",
      book.get("alpha", {}).get("session_id") == "s-1"
      and book.get("alpha", {}).get("status") == "success"
      and book.get("beta", {}).get("session_id") == "s-2")
check("D4 a cost of None is handled", close(book.get("beta", {}).get("cost_usd"), 0))

# --- E: a failure with no result message ---
agent.LEDGER.unlink(missing_ok=True)
status, fake = start("alpha", [
    init("s-3"),
    Exception("Simulated: connection lost"),
])
entry = ledger().get("alpha", {})
check("E1 no crash, and the status is still running", status == "running")
check("E2 the ID from the init message was saved",
      entry.get("session_id") == "s-3" and entry.get("status") == "running"
      and entry.get("attempts") == 1)
status, fake = start("alpha", [
    init("s-3"),
    result("success", "s-3", cost=0.01, text="Done."),
])
check("E3 the next start resumes that ID", call(fake, 0).resume == "s-3" and status == "success")

# --- F: the resume itself fails, so fall back to a new session ---
preset({"alpha": {"session_id": "s-gone", "status": "error_max_turns",
                  "attempts": 1, "cost_usd": 0.02}})
status, fake = start("alpha",
                     [Exception("Simulated: no session found with ID s-gone")],
                     [init("s-new"), result("success", "s-new", cost=0.04, text="Done.")])
entry = ledger().get("alpha", {})
second = call(fake, 1)
check("F1 the job still finishes", status == "success")
check("F2 two calls: first a resume, then a new session",
      len(fake.calls) == 2 and call(fake, 0).resume == "s-gone"
      and second.resume is None and not second.continue_conversation)
check("F3 the new session gets the task plus RECOVERY_NOTE, which says to check the file",
      isinstance(second.prompt, str) and second.prompt.startswith(agent.JOBS["alpha"])
      and agent.RECOVERY_NOTE in second.prompt and "check" in agent.RECOVERY_NOTE.lower())
check("F4 the ledger now holds the new ID",
      entry.get("session_id") == "s-new" and entry.get("status") == "success")
check("F5 both calls were counted, and the old cost was kept",
      entry.get("attempts") == 3 and close(entry.get("cost_usd"), 0.06))

# --- G: the attempts limit ---
preset({"alpha": {"session_id": "s-9", "status": "error_max_turns",
                  "attempts": agent.MAX_ATTEMPTS, "cost_usd": 0.30}})
status, fake = start("alpha")
check("G1 a job at the attempts limit is not called again",
      status == "gave_up" and len(fake.calls) == 0)
preset({"alpha": {"session_id": "s-gone", "status": "error_max_turns",
                  "attempts": agent.MAX_ATTEMPTS - 1, "cost_usd": 0.30}})
status, fake = start("alpha", [Exception("Simulated: no session found with ID s-gone")])
check("G2 the limit also stops the fallback call",
      status == "gave_up" and len(fake.calls) == 1)

# --- H: an unknown job ---
status, fake = start("gamma")
check("H1 an unknown job raises ValueError and calls nothing",
      status.startswith("CRASHED: ValueError") and len(fake.calls) == 0)
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** every line starts with `PASS`. There are 30 lines. Lines printed by your own code may appear between them. If a check fails, read its label first, then the scenario above it. The label says which requirement it tests.

- `CRASHED: ...` in place of a status means an exception escaped `run_job`.
- A `Simulated runaway` message printed by your own `except` line means your code made more `query()` calls than the scenario expects.

### Check 3 — real runs (small cost)

1. Save this as `make_notes.py`. It creates the synthetic notes. Run it again whenever you want to reset them.

   ```python
   """Creates the synthetic notes for the exercise. Run again to reset them."""
   import pathlib

   NOTES = {
       "alpha": ["Login page", "Password reset", "Checkout", "Search",
                 "Order history", "Notifications"],
       "beta": ["Nightly build", "Test data", "Staging deploy", "Log rotation",
                "Backups", "On-call handover"],
   }

   folder = pathlib.Path("notes")
   folder.mkdir(exist_ok=True)
   for name, headings in NOTES.items():
       lines = [f"# Team notes: {name} (synthetic)", ""]
       for number, heading in enumerate(headings, start=1):
           lines += [
               f"## {heading}", "",
               f"Point {number}a about {heading.lower()}: the team agreed a small change.",
               f"Point {number}b about {heading.lower()}: one follow-up is still open.", "",
           ]
       (folder / f"{name}.md").write_text("\n".join(lines))
   print("Wrote notes/alpha.md and notes/beta.md")
   ```

2. Run this sequence and compare each result.

   ```bash
   python make_notes.py
   rm -f jobs.json
   python job_runner.py alpha
   grep -c "^Summary:" notes/alpha.md
   ```

   Expected: status `error_max_turns`, a session ID in the entry, `attempts` 1. The count is from 0 to 5. If the job finished inside 3 turns, lower `FIRST_MAX_TURNS` to 2, reset, and run again. (Check A3 still passes, because it compares with your constant.)

   ```bash
   python job_runner.py alpha
   grep -c "^Summary:" notes/alpha.md
   grep -c "^Summary:" notes/beta.md
   ```

   Expected: status `success`, `attempts` 2, a `cost_usd` above 0. The counts are exactly 6 and 0. More than 6 means the agent redid finished work: look at your `RESUME_PROMPT`.

   ```bash
   python job_runner.py alpha
   ```

   Expected: `success` at once. `attempts` and `cost_usd` are unchanged.

   ```bash
   python job_runner.py beta
   python job_runner.py beta
   cat jobs.json
   ```

   Expected: two entries with different session IDs, both `success`. `grep -c "^Summary:" notes/beta.md` prints 6.

3. Optional kill test. Run `python make_notes.py` and `rm -f jobs.json`, start `python job_runner.py alpha`, and press Ctrl-C after a few seconds. `cat jobs.json` should show `attempts` 1 and a status of `starting` or `running`. Start it again and see whether it carries on. Compare with row 4 of your lab notes.

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare.

Keep `job_runner.py`. Lab 6 needs resume after restart, and topic 8.2 builds on this topic.

Part 1 ends here. Part 2 below is separate. Grade Part 1 first if you like, or do Part 2 first. They share no code.

---

## Part 2 — Hardening: crash-safe writes, a settle step, tenant isolation, a clean stop (added 2026-11, deepening)

**Time:** about 60 minutes. **Cost:** none. Standard library only, no SDK import, no API key, no model call.

The lab and the Part 1 answer name four weak spots. The ledger file is written in one step, so a crash during the write can corrupt it. A `started` entry in the idempotency ledger blocks forever, with no way for a person to resolve it. A tenant who supplies a session ID could reach another tenant's session. And a stop on SIGTERM must interrupt, drain and then save, in that order. You will write a new file, `hardening.py`, that fixes each one. Practise: lesson 3.13, 3.15, 5.4, 5.5 and the "One session directory per tenant" part of section 6.

All data is synthetic. Nothing here touches `~/.claude/projects`.

### H1. `atomic_write_json(path, data)`

- `path` is a `str` or a `pathlib.Path`. Write `data` as JSON to a temporary file in the same folder as `path`, then swap it in with `os.replace(temporary, path)`. Call it as `os.replace(...)` so the check script can watch it.
- After a successful call the folder holds only the target file. No temporary file is left.
- If the swap fails, the old target file must still be complete, and the error must reach the caller.

### H2. `run_once(ledger_path, key, action)` and `settle(ledger_path, key, outcome, result=None)`

`run_once` is the lab's step 16 function with two changes: it takes the ledger path as an argument, and every write goes through `atomic_write_json`.

- Entry `done`: return the saved `result`. Do not call `action`.
- Entry `started`: raise `RuntimeError`. The message must contain the key and the words `started but not confirmed`.
- No entry: save `{"status": "started"}`, call `action()`, save `{"status": "done", "result": <result>}`, return the result.
- If `action()` raises, let the exception out and leave the entry as `started`. You cannot know whether the outside world changed.

`settle` is how a person resolves a `started` entry after checking the outside world.

- `outcome="done"`: replace the entry with `{"status": "done", "result": result}`.
- `outcome="not_done"`: remove the entry, so the action may run again.
- No entry for `key`, or an entry whose status is not `started`: raise `KeyError`.
- Any other `outcome`: raise `ValueError`.

### H3. Per-tenant options and a session lookup

- `TENANT_ROOT = "/srv/tenants"`.
- `check_tenant_id(tenant_id)`: accept only 1 to 64 characters, each a letter, a digit, `-` or `_`. Anything else raises `ValueError`. (This is our own rule, so that an ID cannot contain `/`, `..`, a space or a newline.)
- `tenant_options(tenant_id, session_id=None)`: check the ID, then return a dict with exactly these keys: `cwd` = `<TENANT_ROOT>/<id>/work`; `setting_sources` = `[]`; `resume` = `session_id`; `env` = a dict with `CLAUDE_CODE_DISABLE_AUTO_MEMORY` = `"1"` and `CLAUDE_CONFIG_DIR` = `<TENANT_ROOT>/<id>/claude`. (In real use you would write `ClaudeAgentOptions(**tenant_options(...))`.)
- `resolve_session(table, tenant_id, requested_id=None)`: `table` is your own tenant-to-session dict. Check the tenant ID. With no `requested_id`, return the tenant's own session ID, or `None`. With a `requested_id`, return it only if it equals the tenant's own ID. Otherwise raise `PermissionError`. An ID that belongs to another tenant, and an ID that belongs to nobody, are both refused.

### H4. `async graceful_stop(client, consumer, state, path)`

`client` has an async `interrupt()`. `consumer` is an `asyncio.Task` that drains `client.receive_response()` and fills `state` with the session ID and how the turn ended. Write the stop sequence from lesson 5.4.

- If the consumer is not finished, call `client.interrupt()`. If it is already finished, do not interrupt.
- Wait for the consumer to finish (this is the drain).
- Only then write `state` to `path` with `atomic_write_json`.

### Constraints for Part 2

- Standard library only. Do not import `claude_agent_sdk`.
- No real IDs, keys or paths. The tenant paths are strings only; your code must not create those folders.
- Do not catch and hide the swap error in H1.

### Check kit, part 3 — `check_part2.py`

Save this next to `hardening.py`. It runs in a temporary folder.

```python
"""Offline checks for hardening.py (exercise Part 2). No SDK, no API calls, no cost."""
import asyncio
import json
import os
import pathlib
import tempfile

import hardening

os.chdir(tempfile.mkdtemp())  # every file is created here


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def expect(exc_type, fn, *args):
    """Return the exception if fn(*args) raises exc_type, else None."""
    try:
        fn(*args)
    except exc_type as exc:
        return exc
    except Exception:
        return None
    return None


# --- H1: atomic write ---
os.mkdir("a")
target = pathlib.Path("a/x.json")
hardening.atomic_write_json(target, {"v": 1})
check("P1 writes JSON that reads back", json.loads(target.read_text()) == {"v": 1})
check("P2 leaves no temporary file behind", os.listdir("a") == ["x.json"])

seen = {}
real_replace = os.replace


def spy(src, dst):
    seen["old"] = pathlib.Path(dst).read_text()
    seen["new"] = pathlib.Path(src).read_text()
    real_replace(src, dst)


os.replace = spy
try:
    hardening.atomic_write_json("a/x.json", {"v": 2})  # a str path this time
finally:
    os.replace = real_replace
check("P3 the new data is in a temporary file first and is swapped in with os.replace",
      json.loads(seen.get("old", "null")) == {"v": 1}
      and json.loads(seen.get("new", "null")) == {"v": 2})


def broken(src, dst):
    raise OSError("Simulated crash at the swap")


os.replace = broken
try:
    err = expect(OSError, hardening.atomic_write_json, target, {"v": 3})
finally:
    os.replace = real_replace
check("P4 a failed swap leaves the old file complete, and the error is not hidden",
      err is not None and json.loads(target.read_text()) == {"v": 2})

# --- H2: ledger ---
LED = pathlib.Path("ledger.json")
calls = []


def act():
    calls.append(1)
    return "refunded 1042"


r1 = hardening.run_once(LED, "refund:1042", act)
r2 = hardening.run_once(LED, "refund:1042", act)
check("L1 the same key runs the action once and returns the saved result",
      r1 == r2 == "refunded 1042" and len(calls) == 1)

LED.write_text(json.dumps({**json.loads(LED.read_text()), "refund:2001": {"status": "started"}}))
err = expect(RuntimeError, hardening.run_once, LED, "refund:2001", act)
check("L2 a started entry is refused, and the message names the key",
      err is not None and "refund:2001" in str(err)
      and "started but not confirmed" in str(err) and len(calls) == 1)


def failing():
    raise ValueError("Simulated tool error")


err = expect(ValueError, hardening.run_once, LED, "refund:3001", failing)
check("L3 an action that fails leaves the entry started, not done",
      err is not None and json.loads(LED.read_text())["refund:3001"] == {"status": "started"})

hardening.settle(LED, "refund:2001", "done", "refunded 2001")
check("L4 settle(done) records the result, and later calls return it without running",
      hardening.run_once(LED, "refund:2001", act) == "refunded 2001" and len(calls) == 1)

hardening.settle(LED, "refund:3001", "not_done")
check("L5 settle(not_done) removes the entry, so the action can run again",
      "refund:3001" not in json.loads(LED.read_text())
      and hardening.run_once(LED, "refund:3001", act) == "refunded 1042"
      and len(calls) == 2)

check("L6 settle on a done or unknown key raises KeyError",
      expect(KeyError, hardening.settle, LED, "refund:1042", "done", "x") is not None
      and expect(KeyError, hardening.settle, LED, "nope", "not_done") is not None)

check("L7 all entries are kept, and only ledger.json exists (no leftovers)",
      set(json.loads(LED.read_text())) == {"refund:1042", "refund:2001", "refund:3001"}
      and [n for n in os.listdir(".") if n.startswith("ledger")] == ["ledger.json"])

# --- H3: tenants ---
check("T1 tenant_options builds the isolation recipe",
      hardening.tenant_options("acme", "s-1") == {
          "cwd": "/srv/tenants/acme/work", "setting_sources": [], "resume": "s-1",
          "env": {"CLAUDE_CODE_DISABLE_AUTO_MEMORY": "1",
                  "CLAUDE_CONFIG_DIR": "/srv/tenants/acme/claude"}})
check("T2 no session means resume is None", hardening.tenant_options("zen")["resume"] is None)
unsafe = ["", "../x", "a/b", "a b", "acme\n", "a" * 65, ".."]
check("T3 unsafe tenant IDs raise ValueError",
      all(expect(ValueError, hardening.tenant_options, t) is not None for t in unsafe))
check("T4 a 64-character ID of letters, digits, - and _ is accepted",
      hardening.tenant_options("A_b-9" + "x" * 59)["cwd"].endswith("/work"))

table = {"acme": "s-1", "zen": "s-2"}
check("T5 no requested ID returns the tenant's own session, or None",
      hardening.resolve_session(table, "acme") == "s-1"
      and hardening.resolve_session({}, "acme") is None)
check("T6 a requested ID that matches is returned",
      hardening.resolve_session(table, "acme", "s-1") == "s-1")
check("T7 an ID of another tenant, or of nobody, raises PermissionError",
      expect(PermissionError, hardening.resolve_session, table, "acme", "s-2") is not None
      and expect(PermissionError, hardening.resolve_session, table, "acme", "s-unknown") is not None)
check("T8 resolve_session also rejects an unsafe tenant ID",
      expect(ValueError, hardening.resolve_session, table, "../zen") is not None)


# --- H4: graceful stop ---
class FakeClient:
    def __init__(self):
        self.log = []
        self.stopped = asyncio.Event()

    async def interrupt(self):
        self.log.append("interrupt")
        self.stopped.set()


async def consume(client, state):
    await client.stopped.wait()  # the interrupted turn's messages arrive after interrupt()
    client.log.append("drained")
    # subtype is illustrative; the docs give only terminal_reason for interrupted turns (lab notes row 6)
    state.update(session_id="s-7", status="error_during_execution",
                 terminal_reason="aborted_streaming")


async def stop_while_running():
    client, state = FakeClient(), {}
    consumer = asyncio.create_task(consume(client, state))
    await asyncio.sleep(0)  # let the consumer start and wait
    await hardening.graceful_stop(client, consumer, state, "state_stop.json")
    return client.log


async def stop_when_finished():
    client, state = FakeClient(), {"session_id": "s-8", "status": "success"}

    async def done():
        return None

    consumer = asyncio.create_task(done())
    await consumer
    await hardening.graceful_stop(client, consumer, state, "state_done.json")
    return client.log


log = asyncio.run(stop_while_running())
saved = json.loads(pathlib.Path("state_stop.json").read_text())
check("S1 a running turn is interrupted, then drained, then the state is saved",
      log == ["interrupt", "drained"] and saved.get("session_id") == "s-7"
      and saved.get("terminal_reason") == "aborted_streaming")
log = asyncio.run(stop_when_finished())
check("S2 a finished turn is not interrupted, and the state is still saved",
      log == [] and json.loads(pathlib.Path("state_done.json").read_text())["status"] == "success")
```

```bash
python check_part2.py
```

**Pass mark:** all 21 lines start with `PASS`. A line that reads `FAIL` names the requirement: P is H1, L is H2, T is H3, S is H4. A traceback means an exception escaped your code where the check did not expect one.

Then grade Part 2 with items M17 to M21 and Q11 to Q13 in `rubric.md`, and compare with `solution.md`, section A.5.
