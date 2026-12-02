Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 6.3 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the job runner

### A.1 Reference `job_runner.py`

```python
"""Job runner that survives restarts. Learning prototype, not production."""
import asyncio
import json
import pathlib
import sys

from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage, SystemMessage

MODEL = "claude-sonnet-5-5"
LEDGER = pathlib.Path("jobs.json")

FIRST_MAX_TURNS = 3       # low on purpose, so a first run stops early
RESUME_MAX_TURNS = 20     # higher, so a resumed run can finish
FIRST_BUDGET_USD = 0.20
RESUME_BUDGET_USD = 0.40
MAX_ATTEMPTS = 4          # most query() calls one job may ever have

TASK = ("In {path}, add one line that starts with 'Summary:' directly under each "
        "'## ' heading. Work on one heading at a time. Do not change any other line.")

JOBS = {
    "alpha": TASK.format(path="notes/alpha.md"),
    "beta": TASK.format(path="notes/beta.md"),
}

RESUME_PROMPT = ("You were stopped part-way through the task. Check the current state "
                 "of the file first. Then finish. Do not redo finished work.")
RECOVERY_NOTE = ("An earlier attempt at this task was lost, and it may already have "
                 "changed the file. Check the current state of the file first. "
                 "Do not redo finished work.")


def load_ledger():
    return json.loads(LEDGER.read_text()) if LEDGER.exists() else {}


def save_entry(name, entry):
    ledger = load_ledger()  # read again, so other jobs' entries are kept
    ledger[name] = entry
    LEDGER.write_text(json.dumps(ledger, indent=2))


def init_session_id(message):
    """The session ID inside a SystemMessage, or None."""
    data = getattr(message, "data", None)
    return data.get("session_id") if isinstance(data, dict) else None


async def attempt(name, entry, prompt, resume_id):
    """One query() call. Saves the entry as messages arrive.
    Returns True if any message carried a session ID."""
    first_attempt = entry["attempts"] == 0
    entry["attempts"] += 1
    entry["status"] = "starting"
    save_entry(name, entry)  # count the attempt before any money is spent

    extra = {"resume": resume_id} if resume_id else {}
    options = ClaudeAgentOptions(
        model=MODEL,
        allowed_tools=["Read", "Edit", "Glob", "Grep"],
        max_turns=FIRST_MAX_TURNS if first_attempt else RESUME_MAX_TURNS,
        max_budget_usd=FIRST_BUDGET_USD if first_attempt else RESUME_BUDGET_USD,
        **extra,
    )

    seen_id = False
    try:
        async for message in query(prompt=prompt, options=options):
            if not seen_id and isinstance(message, SystemMessage):
                early_id = init_session_id(message)
                if early_id:
                    seen_id = True
                    entry["session_id"] = early_id
                    entry["status"] = "running"
                    save_entry(name, entry)
            if isinstance(message, ResultMessage):
                seen_id = True
                entry["session_id"] = message.session_id
                entry["status"] = message.subtype
                if message.total_cost_usd is not None:
                    entry["cost_usd"] += message.total_cost_usd
                save_entry(name, entry)
                if message.subtype == "success":
                    print(message.result)
    except Exception as error:
        print(f"[{name}] session ended with an error: {error}")
    return seen_id


async def run_job(name):
    if name not in JOBS:
        raise ValueError(f"Unknown job {name!r}. Known jobs: {', '.join(sorted(JOBS))}.")

    entry = load_ledger().get(name) or {
        "session_id": None, "status": "new", "attempts": 0, "cost_usd": 0.0,
    }
    if entry["status"] == "success":
        print(f"[{name}] already finished.")
        return "success"
    if entry["attempts"] >= MAX_ATTEMPTS:
        print(f"[{name}] gave up: {entry['attempts']} attempts, the limit is {MAX_ATTEMPTS}.")
        return "gave_up"

    old_id = entry["session_id"]
    if old_id:
        if await attempt(name, entry, RESUME_PROMPT, old_id):
            return entry["status"]
        # The resume ended and no message carried a session ID: treat the session as lost.
        entry["session_id"] = None
        entry["status"] = "resume_failed"
        save_entry(name, entry)
        if entry["attempts"] >= MAX_ATTEMPTS:
            return "gave_up"

    prompt = JOBS[name] if entry["attempts"] == 0 else JOBS[name] + "\n\n" + RECOVERY_NOTE
    await attempt(name, entry, prompt, None)
    return entry["status"]


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python job_runner.py " + "|".join(sorted(JOBS)))
    job = sys.argv[1]
    final = asyncio.run(run_job(job))
    print(f"[{job}] status: {final}")
    print(json.dumps(load_ledger().get(job), indent=2))
```

### A.2 Expected output of `check_offline.py`

Every line starts with `PASS`. There are 30 lines: A1 to A6, B1 to B7, C1 and C2, D1 to D4, E1 to E3, F1 to F5, G1 and G2, H1. Between them you see lines printed by the runner itself, such as `[alpha] session ended with an error: Claude Code returned an error result: <turn-limit report>`. That is expected. (The text after the colon is illustrative: it is the scripted exception in `check_offline.py`; a real SDK prints the CLI's own report.)

### A.3 The reasoning for each decision

**There are two stores, and the code keeps them apart.** The SDK writes the session file. The runner writes `jobs.json`. The ledger answers the two questions a restarted program cannot answer from empty variables: which session belongs to this job, and how did the last run end. This is the lesson's `state.json`, with one entry per job.

**Resume by explicit ID, never continue.** The folder holds one session per job. Continue finds the most recent session in the current directory, which may belong to the other job. Resume takes a specific ID, and the docs say it is required when there are multiple sessions. Check D2 would catch a runner that continued alpha's session for beta.

**The ID is saved twice: at the init message and at every result.** The result carries `session_id` on success and on error, so the save sits outside the `if message.subtype == "success"` branch. But a connection failure, a process failure or a hard kill yields no result message. The early save from `SystemMessage.data` is the only ID available then. Check E proves it: the run ends with no result, and the next start can still resume.

**`seen_id` guards the early save.** The docs say a few trailing system events can arrive after the result. Without the guard, a late system message could set the status back to `"running"`, and a finished job would be resumed and paid for again on the next start. Check B5 scripts exactly that.

**`init_session_id` is one small function.** The brief says only that the ID is "nested inside `SystemMessage.data`". It does not give the key. This function is the one place to change if row 1 of your lab notes shows a different shape. It returns `None` when `data` is not a dictionary, so an unexpected shape cannot crash the run.

**The save is inside the loop, and the loop is inside `try` / `except`.** A single-shot `query()` yields the error result and then raises. If the save came after the loop, the raise would skip it. With the save inside the loop, the ledger is already correct when the error arrives, and the `except` only has to stop the error from ending the program.

**`subtype` is checked before `result`.** `result` exists only on `success`. The fake counts every read of `result` on another subtype, and check A6 expects zero.

**`total_cost_usd` is checked for `None`.** In Python it is optional. Adding `None` to a number raises `TypeError`. Your own `except` would catch that error, so the run would look fine while the cost total was wrong. Check D4 scripts a result with no cost.

**No `break` at the result.** The docs say to iterate the stream to completion. Check B6 looks at whether the fake's stream was read to the end.

**Higher limits on every later attempt.** The documented recovery from `error_max_turns` and `error_max_budget_usd` is to resume with a higher limit. Resuming with the same limit ends the same way each time. The rule "first attempt low, later attempts high" is simple to state and to check. The low first limit exists only so that you can practise recovery. A real runner would start with a limit that fits the job.

**A finished job is not run again.** The status is stored with the ID. On `success` the function returns before it builds any options. Without that, every start of the program would resume the session and spend money with nothing left to do.

**Attempts are counted before the call, and capped.** `max_turns` and `max_budget_usd` bound one run. They do not bound a program that is restarted again and again. `MAX_ATTEMPTS` does. With the constants used here the worst case for one job is about $0.20 + 3 × $0.40 = $1.40, plus the small amount by which a run can pass its budget. The count is saved before the call, so an attempt that is killed half-way still counts. The cap is the exercise's own design, built on the lesson's advice that a loop that keeps resuming must not run up cost.

**The fallback starts fresh and says what it knows.** The lesson's prototype has no answer when the resume itself fails, for example when the session file is missing. A failure of that kind may yield no result message. The runner then clears the ID, so that a later start does not try the same lost session again, and starts a new session. The new session has no history, so the prompt must carry what the program knows: the task, and the fact that an earlier attempt may have changed the file. This is the third option the docs give for work across hosts: save what you need as application state and pass it into a fresh session's prompt.

**The fallback only fires when no ID arrived at all.** If the init message arrived, the session was found, and the failure came later. Throwing that session away would lose good history. In that case the status stays `"running"` and the next start resumes it. This rule is the exercise's own. The docs pages do not describe the exact shape of a failed resume, so check it against your lab notes before you rely on it.

**Both prompts say "check the file first".** A session holds the conversation, not the filesystem. After a stop, the agent's memory of what it did may not match the disk: an edit may have landed after the last message that was saved, or a person may have changed the file. Telling the agent to look is cheap. The proof is check 3: exactly 6 `Summary:` lines, not 7 or more.

**`save_entry` reads the ledger again before it writes.** `run_job("alpha")` holds only alpha's entry in memory. Writing a file that contains only that entry would delete beta's. Check D3 covers this.

**The ledger holds four small fields.** No prompt text, no file contents, no answers. Transcripts are sensitive and already live in the session files. The ledger should not become a second copy of them.

**`allowed_tools` is `Read`, `Edit`, `Glob`, `Grep`.** The task reads one file and edits it. The same list is passed on resumed calls, as the docs' resume example does. Nothing needs `Bash` or `Write`.

### A.4 Known limits of this answer

Do not fix these now. Name them when you grade yourself.

- `jobs.json` is written in one step. A crash during the write can leave a broken file, and the next start would fail on `json.loads`.
- Two copies of the program working on different jobs at the same moment can overwrite each other's ledger writes. `save_entry` narrows the gap but does not close it.
- A resumed call that fails for a passing reason, such as a network error before the init message, is treated as a lost session. The fallback then gives up good history.
- `allowed_tools` pre-approves. It does not remove other tools. Topic 6.1 showed `permission_mode="dontAsk"` and `disallowed_tools` for a real boundary. They are left out here to keep the options the same as the lesson's.
- Everything is on one machine. On another host the session file does not exist, and only the fallback path would work. A `session_store` adapter or copying the `.jsonl` file are the other documented options.
- A very long resumed session may be compacted, and early instructions may be lost. Rules that must persist belong in CLAUDE.md.
- Ctrl-C is not caught, because it is not an ordinary exception. The ledger is still correct, because every save happens before or during the stream.
- A run that ends on a refusal or a failed final request can still have subtype `"success"`; this script saves it as done. Check `stop_reason` and `terminal_reason` (lesson 3.14) before saving `"success"`. Source: the Python reference, section `ResultError` (the URL is in `resources.md`, fact 50). Why it matters: `run_job` returns `"success"` at once on the next start, so a failed run is never resumed. A fix would be to save a different status (for example `"needs_review"`) when `stop_reason == "refusal"` or `terminal_reason == "api_error"`. The exercise checks do not test this, so the reference leaves it out.

### A.5 Part 2 reference: `hardening.py` (added 2026-11, deepening)

```python
"""Hardening helpers. Learning prototype, not production."""
import json
import os
import pathlib
import re

TENANT_ROOT = "/srv/tenants"
_TENANT_ID = re.compile(r"[A-Za-z0-9_-]{1,64}")


def atomic_write_json(path, data):
    path = pathlib.Path(path)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(json.dumps(data, indent=2))  # a crash here only damages the temp file
    os.replace(tmp, path)                       # the swap is one step: old file or new file


def _read(path):
    path = pathlib.Path(path)
    return json.loads(path.read_text()) if path.exists() else {}


def run_once(ledger_path, key, action):
    ledger = _read(ledger_path)
    entry = ledger.get(key)
    if entry and entry["status"] == "done":
        return entry["result"]
    if entry and entry["status"] == "started":
        raise RuntimeError(f"{key}: started but not confirmed. Check the outside world first.")
    ledger[key] = {"status": "started"}
    atomic_write_json(ledger_path, ledger)
    result = action()  # if this raises, the entry stays 'started'
    ledger = _read(ledger_path)  # read again, so nothing written meanwhile is lost
    ledger[key] = {"status": "done", "result": result}
    atomic_write_json(ledger_path, ledger)
    return result


def settle(ledger_path, key, outcome, result=None):
    ledger = _read(ledger_path)
    entry = ledger.get(key)
    if not entry or entry["status"] != "started":
        raise KeyError(f"{key}: no 'started' entry to settle")
    if outcome == "done":
        ledger[key] = {"status": "done", "result": result}
    elif outcome == "not_done":
        del ledger[key]
    else:
        raise ValueError(f"outcome must be 'done' or 'not_done', not {outcome!r}")
    atomic_write_json(ledger_path, ledger)


def check_tenant_id(tenant_id):
    if not isinstance(tenant_id, str) or not _TENANT_ID.fullmatch(tenant_id):
        raise ValueError(f"unsafe tenant id: {tenant_id!r}")


def tenant_options(tenant_id, session_id=None):
    check_tenant_id(tenant_id)
    return {
        "cwd": f"{TENANT_ROOT}/{tenant_id}/work",
        "setting_sources": [],
        "resume": session_id,
        "env": {"CLAUDE_CODE_DISABLE_AUTO_MEMORY": "1",
                "CLAUDE_CONFIG_DIR": f"{TENANT_ROOT}/{tenant_id}/claude"},
    }


def resolve_session(table, tenant_id, requested_id=None):
    check_tenant_id(tenant_id)
    own = table.get(tenant_id)
    if requested_id is None:
        return own
    if requested_id != own:
        raise PermissionError(f"session {requested_id!r} is not mapped to tenant {tenant_id!r}")
    return requested_id


async def graceful_stop(client, consumer, state, path):
    if not consumer.done():
        await client.interrupt()  # stop the turn
    await consumer                # drain: the interrupted turn's result message carries the ID
    atomic_write_json(path, state)  # save last, from what the drain collected
```

Expected output of `check_part2.py`: 21 lines, all `PASS`: P1 to P4, L1 to L7, T1 to T8, S1 and S2. Not run by the content team; the stated output comes from reading the check script against this code.

**Reasoning for each decision**

- **Temporary file in the same folder, then `os.replace`.** A plain `write_text` truncates the target and then writes. A crash in between leaves a half file, and the next `json.loads` fails. Writing the temporary file first means a crash damages only the temporary file. `os.replace` swaps in one step, so a reader sees the old complete file or the new complete file. The temporary file must be in the same folder so that the swap stays on one filesystem. A production version would also call `os.fsync` on the file before the swap, so a power loss cannot leave an empty file (our advice; the lesson does not cover it, so it is not checked). Atomic writes fix a corrupt file. They do not fix two processes racing: the read-modify-write in `run_once` still needs a lock or a database.
- **`started` is conservative.** If the action raises, the code cannot know whether the outside world changed, so it leaves `started`. Treating a failure as "not done" would be wrong for a tool that failed after sending the request. This is the lesson's own rule: `started` means "unknown: check the outside world".
- **`settle` is the way out of `started`.** Without it a `started` entry blocks that key forever and the only remedy is to edit the file by hand. `settle` makes the human decision explicit and keeps it in the same atomic store. It raises `KeyError` on a key that is not `started`, so a person cannot silently overwrite a `done` record. `not_done` deletes the entry so that the next call can run the action once more; use it only after checking the outside world.
- **Strict tenant ID check with `fullmatch`.** `re.fullmatch` requires the whole string to match, so `acme\n`, `a/b` and `..` all fail. `re.match` with `$` would let a trailing newline through. The ID becomes part of a path, so a character like `/` could point one tenant's `cwd` into another tenant's folder. The 1-to-64 length and character set are our rule, not a documented one. (The docs give the same shape for the optional `CLAUDE_CODE_PROJECT_DIR_NAME`, but that is a different setting.)
- **`resolve_session` compares with your own table.** The lesson says resume by ID can find sessions beyond the current project directory (Claude Code v2.1.223 and later). If a tenant could pass any ID, on a shared machine and config directory it might reach another tenant's session. The table is the only authority. An unknown ID and another tenant's ID get the same error, so the error does not reveal which IDs exist.
- **Per-tenant `CLAUDE_CONFIG_DIR` and `cwd`.** These are the documented recipe. This function builds them and nothing more. It does not create folders or start a process, which is why it can be checked with no SDK.
- **`graceful_stop` order: interrupt, drain, save.** `interrupt()` does not clear the message buffer. The interrupted turn's `ResultMessage` stays in the stream, and it carries the `session_id`. The consumer task reads it, so `await consumer` is what fills `state`. Saving before the drain would write an empty `state`. Interrupting a finished turn is pointless, so the code checks `consumer.done()` first. The signal handler that sets the stop flag (lesson 5.4) is not part of this function; it only sets a flag. If the process gets SIGKILL, none of this runs, which is why `run.py` also saves the ID at the init message.

**Known limits of this answer.** The ledger is one JSON file with no lock. `graceful_stop` has no timeout, so a consumer that never finishes blocks the stop forever; a real service would add an `asyncio.timeout` and a hard exit. Nothing here was tested against a real SIGTERM, a real `interrupt()` or a real store. The lab's Step 15 does that.

---

## Part B — Debug task: the code helpdesk

### B.1 The three faults

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 1 | Follow-ups use continue, not resume by ID | `extra = {"continue_conversation": True} if user in sessions else {}` | 6 |
| 2 | `result` is read without checking `subtype` | `print("Answer:", message.result)` | 5 |
| 3 | No `try` / `except` around the loop, and the save is after the loop | `async for ...` with `save_sessions(...)` below it | 3 |

### B.2 Why each symptom appears

**Symptom 1 — Bob gets Alice's history.** The code stores every user's session ID and then never uses it. For a known user it sets `continue_conversation=True`. Continue finds the most recent session in the current directory. Alice asked last, so the most recent session was hers, and Bob's follow-up became the next message in Alice's conversation. Your colleague tested alone, so the most recent session was always their own. The offline output shows the cause in one line: `resume=None continue_conversation=True`.

**Symptom 2 — `Answer: None`.** The question was too big for 6 turns. The run ended with a result whose subtype is `error_max_turns`. That message has no `result`. The code prints `message.result` for every result message, so it printed an empty value in the same format as a real answer.

**Symptom 3 — the traceback and the lost conversation.** A single-shot `query()` yields the error result and then raises an error with the failure text. Nothing catches it, so it ends the program. The two lines that store the session ID are after the loop, so they never ran. The ID was in a variable and was lost with the process. On Alice's next message, `user in sessions` was false, and the code started a new session.

### B.3 Fixed `ask`

Only `ask` changes.

```python
async def ask(user, question):
    old_id = load_sessions().get(user)
    extra = {"resume": old_id} if old_id else {}             # fix 1: this user's session
    options = ClaudeAgentOptions(
        model=MODEL,
        allowed_tools=["Read", "Glob", "Grep"],
        max_turns=6,
        max_budget_usd=0.30,
        **extra,
    )
    try:                                                     # fix 3: catch the raise
        async for message in query(prompt=question, options=options):
            if isinstance(message, ResultMessage):
                sessions = load_sessions()                   # fix 3: save inside the loop
                sessions[user] = message.session_id
                save_sessions(sessions)
                if message.subtype == "success":             # fix 2: check subtype first
                    print("Answer:", message.result)
                else:
                    print("No answer. The run stopped:", message.subtype)
    except Exception as error:
        print(f"Session ended with an error: {error}")
```

### B.4 Expected output after the fix

```text
$ python repro.py 1
Answer: Bob's answer.
query() call 1: resume='s-bob' continue_conversation=False max_turns=6
state file: {'bob': 's-bob', 'alice': 's-alice'}
result read on a non-success message: 0 time(s)

$ python repro.py 2
No answer. The run stopped: error_max_turns
Session ended with an error: Claude Code returned an error result: <turn-limit report>
--- after the first question ---
query() call 1: resume=None continue_conversation=False max_turns=6
state file: {'alice': 's-alice'}
result read on a non-success message: 0 time(s)
Answer: Alice's answer.
--- after the follow-up ---
query() call 1: resume=None continue_conversation=False max_turns=6
query() call 2: resume='s-alice' continue_conversation=False max_turns=6
state file: {'alice': 's-alice'}
result read on a non-success message: 0 time(s)
```

Your wording for the two new lines can differ.

### B.5 The reasoning for each fix

**Fix 1: `resume=<this user's ID>`.** With several sessions in one directory, resume by ID is the only way to be sure which conversation you reopen. A tempting wrong fix is to keep continue and add the ID as well. The ID alone is enough, and continue is the part that picks the wrong session. A second wrong fix is to give each user a separate working folder so that continue finds the right one. That changes which files the agent sees, and it still breaks when one user has two conversations.

**Fix 2: check `subtype` before `result`.** `result` exists only on `success`. The other subtypes are not answers. Printing which subtype stopped the run tells the user something true.

**Fix 3 has two halves, and both are needed.** The `try` / `except` stops the traceback. Moving the save inside the loop keeps the ID. If you add only the `try` / `except` and leave the save after the loop, it works, because execution carries on after the `except`. But it then saves `None` for a failure that yielded no result message, and it would wipe a good ID that the user already had. Saving where the result arrives writes an ID only when there is one. If you move the save and add no `try` / `except`, the ID is kept and the program still dies with a traceback.

**Reading the state again just before writing.** The fixed code calls `load_sessions()` at the moment it saves. The original loaded once at the start and wrote that copy back after a long agent run. Any ID another user saved in between was lost. This was not one of the three planted faults, and the scenarios do not test it. It is worth fixing while you are there.

**What was not a fault.** The state file maps one user to one ID. `allowed_tools` is read-only, which fits a helpdesk that answers questions. `max_turns` and `max_budget_usd` are both set. The ID is taken from `ResultMessage.session_id` on every result, not only on success. If you "fixed" any of these, check that you did not change correct behaviour.

### B.6 If you found something else

- **The same limit after a limit error (mistake 8).** After Alice's run hits 6 turns, her follow-up also gets 6 turns. For one long task that is resumed, the lesson says to resume with a higher limit. Here each follow-up is a new question, and the docs do not say whether turn counts carry over into a resumed run. Raising the limit after an `error_max_turns` status is a reasonable improvement. It is not one of the three planted faults.
- **No early save from the init message (mistake 4).** True: a hard kill loses the ID of a first question. The lesson marks the early save as the content team's advice. Adding it is good and is not required here.
- Compare by behaviour, not by wording. Your fix is right if both scenarios give the outputs in the table in `debug.md`.

### B.7 Part 2: the stop button (added 2026-11, deepening)

**The fault.** `stop_and_ask` calls `interrupt()` and then goes straight to `ask`, without draining. This matches common mistake 16 in `lesson.md` section 8, "Not draining after `interrupt()`".

**Why the symptom appears.** `interrupt()` "does not clear the message buffer". The interrupted turn's own `ResultMessage` stays in the stream. `receive_response()` ends after a `ResultMessage`, so the first read after the new `query()` returns the stale result, which is not a `success`, so `read_answer` returns `None`. That is `Answer: None`. The reply to "Just say hello" is still in the buffer, so the next read hands it back for "What is 2+2?". From then on every answer is one behind. The offline fake reproduces exactly this, using the two documented facts.

**The fix.** Drain the interrupted turn first.

```python
async def stop_and_ask(client, question):
    """The user pressed Stop and typed a new question."""
    await client.interrupt()
    async for _ in client.receive_response():  # drain the interrupted turn, no break
        pass
    return await ask(client, question)
```

Expected output of `repro_stop.py` after the fix:

```text
stop_and_ask: reply to: Just say hello
ask: reply to: What is 2+2?
```

**Reasoning.** The drain loop reads and throws away the stale messages, including the interrupted `ResultMessage` (its `terminal_reason` is `aborted_streaming` or `aborted_tools`). If you wanted the interrupted turn's session ID, you would read it from that result instead of discarding it, as `graceful_stop` does. The loop has no `break`, because the Python reference warns that breaking out early can cause asyncio cleanup issues. Reusing `read_answer` for the drain would also work here, since `receive_response()` ends after the result.

**Wrong fixes.** Calling `receive_response()` twice inside `ask` ("read two results") would break every normal turn. Sleeping after `interrupt()` does not remove messages. Creating a new client would drop the session unless you also resume it. **What was not a fault:** `read_answer` checks `subtype` before `result` (mistake 5 avoided). It also stores the answer and lets the loop finish, then returns after the loop, so it has no early exit. (An earlier draft of this task returned from inside the loop. That is an early exit in the same way `break` is, and the Python reference warns against it. It was low-risk only because `receive_response()` ends at the `ResultMessage`, but it is not a pattern to copy, and it was not the planted fault.)

**Limit.** The fake mimics what the docs say about the buffer. The docs do not say how much is left in every timing, so confirm it with the lab's Step 14.
