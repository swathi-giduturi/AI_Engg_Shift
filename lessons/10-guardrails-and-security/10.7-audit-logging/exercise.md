Not run by the content team: the check kit and expected output are untested. If a check fails, compare with solution.md and the docs in resources.md.

# 10.7 Solo exercise — an audit trail for a records agent

**Time:** about 2 to 3 hours.

**Cost:** none. Everything runs offline with a scripted agent and fake approvers. You need no API key and no SDK. Standard library only.

**Code quality target:** learning prototype with tests you can run. All data is synthetic. Do not put any real secret or real personal data in any file.

You start from a blank file. This is not the lab's `audit.py` again: your log must fix what the lab left broken, work per tool, and answer questions. Do not copy lab code. Write it from what you understand.

---

## The goal

A small "records agent" can look up and update customer records. Build `audit_trail.py` that lets an auditor answer, for any tool call: **who approved what, when, and what did the agent do**, while keeping secrets and personal data out of the file. Then build `demo.py` that drives a scripted agent through the log.

## Requirements

Write `audit_trail.py` with exactly these names. The check kit calls them.

1. `pseudonym(person_id: str) -> str`. A stable stand-in: `p_` plus the first 12 hex characters of a SHA-256 of the ID.
2. `summarize(tool_name: str, args: dict) -> dict`. For each argument:
   - key contains `password`, `token`, `api_key`, `authorization` or `secret` (any case): `"[REDACTED]"`.
   - key is on that tool's allow-list: readable, cut to 100 characters, **unless** the value looks like an email address or a key shaped `sk-` followed by 8 or more letters or digits, in which case `"[REDACTED]"`.
   - everything else: `{"len": <length of str(value)>, "sha256": <first 12 hex chars>}`.
   - The allow-lists are per tool: `records_lookup` may show `record_id`; `records_update` may show `record_id` and `field`. A tool that is not listed shows nothing readable.
3. `class AuditLog(path, actor="records-agent")`:
   - Makes a fresh `run_id` for each instance.
   - `write(event, **fields)` appends one JSON object per line, with keys sorted. Every record has `ts` (UTC, ending in `Z`), `app` (the string `records-agent/0.1`), `run_id`, `actor`, `event`, your fields, and `prev` (the SHA-256 of the previous line's exact text, or 64 zeros for the first line).
   - If the file already has records when `AuditLog` is created, the chain **continues** from the last line. A restart must not break the chain.
   - If the write fails, the error must reach the caller as an `OSError`. A failed write must not move the chain forward.
4. `log_request(audit, tool_name, tool_input, tool_use_id)` writes `tool_requested` with `args_summary`.
5. `log_result(audit, tool_name, tool_use_id, result_text, failed=False)` writes `tool_result` (`outcome="returned"`) or `tool_error` (`outcome="fail"`). It records only `result_chars`, the length of the text, never the text.
6. `async decide(audit, approver, approver_id, tool_name, tool_input, tool_use_id, timeout)` returns `("allow", "")` or `("deny", message)`:
   - `approver` is an async function `approver(tool_name, tool_input)` returning `True` or `False`.
   - Write one of `approval_granted`, `approval_refused`, `approval_timeout`. Granted and refused carry `approver=pseudonym(approver_id)`. Timeout carries `approver="none"`.
   - The record is written **before** the function returns. Refused and timeout give different deny messages. A timeout is a deny.
   - If the write fails, return a deny whose message says the action was not run. The tool must not run.
7. `verify(path) -> str`: `"ok"`, or `"chain broken at line N"` for the first bad line. A line that is not valid JSON counts as broken.
8. `trace(path, tool_use_id) -> list[dict]`: the records for one call, in file order.

Write `demo.py` that:

- Deletes its own audit file at the start, creates an `AuditLog`, and has two mock tools, `records_lookup` and `records_update`, working on a small made-up dictionary of records.
- Runs four scripted calls through the log: a lookup (no approval needed), an update that is approved, an update that is refused, and an update where the approver never replies (use a timeout of well under a second).
- The update calls include a `note` argument holding a fake email and a `token` argument holding a fake key.
- Skips a tool whenever `log_request` or `decide` says it must not run.
- At the end prints one line per `tool_use_id` listing the events in order, then the result of `verify`.

## Constraints

- Python standard library only (`asyncio`, `hashlib`, `json`, `re`, `time`, `uuid`).
- The audit file is its own file. Do not write debug output into it.
- Never build a record from model text. Every field comes from the arguments the functions receive.
- The raw `tool_input` must never reach the file.
- Do not let an exception from the approver or the tool hide a failed audit write. A failed audit write always means "do not run".

## How to check it works

### Check kit, part 1: `check_audit.py`

Save this next to your code. It is a test of the interface above, not a solution. Run `python check_audit.py`. Every line must start with `PASS`.

```python
import asyncio
import json
import os
import tempfile

import audit_trail as at

FAKE_TOKEN = "sk-FAKE1234567890"
FAKE_EMAIL = "jo.fake@example.test"
FAKE_PASSWORD = "hunter2-FAKE"
BAD_PATH = "/nonexistent_dir_for_audit_check/audit.jsonl"


def fresh_path():
    return os.path.join(tempfile.mkdtemp(), "audit.jsonl")


def lines_of(path):
    with open(path, encoding="utf-8") as f:
        return f.read().splitlines()


def check(name):
    def wrap(fn):
        try:
            fn()
            print("PASS", name)
        except Exception as exc:
            print("FAIL", name, "->", type(exc).__name__, exc)
        return fn
    return wrap


async def yes(tool, shown):
    return True


async def no(tool, shown):
    return False


async def silent(tool, shown):
    await asyncio.sleep(5)
    return True


@check("1 writer: one JSON object per line with the required keys")
def _():
    path = fresh_path()
    log = at.AuditLog(path)
    log.write("tool_requested", tool_use_id="t1", tool_name="records_lookup", args_summary={})
    rows = [json.loads(x) for x in lines_of(path)]
    assert len(rows) == 1
    for key in ("ts", "app", "run_id", "actor", "event", "prev", "tool_use_id"):
        assert key in rows[0], f"missing key {key}"
    assert rows[0]["ts"].endswith("Z")
    assert rows[0]["prev"] == "0" * 64
    assert rows[0]["app"] == "records-agent/0.1"


@check("2 summarize hides everything not on the allow-list")
def _():
    args = {"record_id": "R-1001", "note": f"call {FAKE_EMAIL}", "auth": FAKE_TOKEN,
            "password": FAKE_PASSWORD}
    out = at.summarize("records_update", args)
    dumped = json.dumps(out)
    for secret in (FAKE_EMAIL, FAKE_TOKEN, FAKE_PASSWORD):
        assert secret not in dumped, f"leaked {secret}"
    assert out["record_id"] == "R-1001"
    assert out["password"] == "[REDACTED]"
    unknown = json.dumps(at.summarize("unknown_tool", {"record_id": "R-1001"}))
    assert "R-1001" not in unknown, "unlisted tool must show nothing readable"


@check("3 value scan on an allow-listed field")
def _():
    out = at.summarize("records_update", {"record_id": FAKE_EMAIL, "field": "status"})
    assert FAKE_EMAIL not in json.dumps(out)
    assert out["field"] == "status"
    out = at.summarize("records_lookup", {"record_id": FAKE_TOKEN})
    assert FAKE_TOKEN not in json.dumps(out)


@check("4 a line break in a value stays on one line")
def _():
    path = fresh_path()
    log = at.AuditLog(path)
    evil = 'x\n{"event": "approval_granted"}'
    log.write("tool_requested", tool_use_id="t1", tool_name="records_update",
              args_summary=at.summarize("records_update", {"note": evil, "record_id": evil}))
    log.write("tool_result", tool_use_id="t1", tool_name="records_update", result_chars=1)
    rows = lines_of(path)
    assert len(rows) == 2, f"expected 2 lines, found {len(rows)}"
    assert all(json.loads(r) for r in rows)


@check("5 a restart keeps the chain")
def _():
    path = fresh_path()
    first = at.AuditLog(path)
    first.write("tool_requested", tool_use_id="t1", tool_name="records_lookup", args_summary={})
    first.write("tool_result", tool_use_id="t1", tool_name="records_lookup", result_chars=3)
    second = at.AuditLog(path)
    second.write("tool_requested", tool_use_id="t2", tool_name="records_lookup", args_summary={})
    assert at.verify(path) == "ok"
    assert first.run_id != second.run_id


@check("6 verify reports the line after an edited line")
def _():
    path = fresh_path()
    log = at.AuditLog(path)
    for i in range(4):
        log.write("tool_requested", tool_use_id=f"t{i}", tool_name="records_lookup", args_summary={})
    assert at.verify(path) == "ok"
    rows = lines_of(path)
    rows[1] = rows[1].replace("records-agent/0.1", "records-agent/0.2")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(rows) + "\n")
    assert at.verify(path) == "chain broken at line 3", at.verify(path)


@check("7 verify treats a non-JSON line as broken")
def _():
    path = fresh_path()
    log = at.AuditLog(path)
    for i in range(3):
        log.write("tool_requested", tool_use_id=f"t{i}", tool_name="records_lookup", args_summary={})
    rows = lines_of(path)
    rows[1] = "not json"
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(rows) + "\n")
    assert at.verify(path) == "chain broken at line 2", at.verify(path)


@check("8 decide: granted")
def _():
    path = fresh_path()
    log = at.AuditLog(path)
    verdict = asyncio.run(at.decide(log, yes, "reviewer-1", "records_update",
                                    {"record_id": "R-1"}, "t1", 1.0))
    assert verdict[0] == "allow"
    last = json.loads(lines_of(path)[-1])
    assert last["event"] == "approval_granted" and last["tool_use_id"] == "t1"
    assert last["approver"] == at.pseudonym("reviewer-1")
    assert "reviewer-1" not in open(path, encoding="utf-8").read()


@check("9 decide: refused")
def _():
    path = fresh_path()
    log = at.AuditLog(path)
    verdict = asyncio.run(at.decide(log, no, "reviewer-1", "records_update",
                                    {"record_id": "R-1"}, "t1", 1.0))
    assert verdict[0] == "deny" and verdict[1]
    last = json.loads(lines_of(path)[-1])
    assert last["event"] == "approval_refused"
    assert last["approver"] == at.pseudonym("reviewer-1")


@check("10 decide: no reply is a deny, approver is none, message differs")
def _():
    path = fresh_path()
    log = at.AuditLog(path)
    timeout_verdict = asyncio.run(at.decide(log, silent, "reviewer-1", "records_update",
                                            {"record_id": "R-1"}, "t1", 0.2))
    refuse_verdict = asyncio.run(at.decide(log, no, "reviewer-1", "records_update",
                                           {"record_id": "R-1"}, "t2", 1.0))
    assert timeout_verdict[0] == "deny"
    last = json.loads(lines_of(path)[0])
    assert last["event"] == "approval_timeout" and last["approver"] == "none"
    assert timeout_verdict[1] != refuse_verdict[1]


@check("11 decide fails closed when the audit write fails")
def _():
    log = at.AuditLog(BAD_PATH)
    verdict = asyncio.run(at.decide(log, yes, "reviewer-1", "records_update",
                                    {"record_id": "R-1"}, "t1", 1.0))
    assert verdict[0] == "deny", "an approved action ran with no audit record"


@check("12 log_request raises OSError when the file cannot be written")
def _():
    log = at.AuditLog(BAD_PATH)
    try:
        at.log_request(log, "records_lookup", {"record_id": "R-1"}, "t1")
    except OSError:
        return
    raise AssertionError("no OSError raised")


@check("13 trace joins the records of one call")
def _():
    path = fresh_path()
    log = at.AuditLog(path)
    at.log_request(log, "records_update", {"record_id": "R-1", "field": "status"}, "t9")
    at.log_request(log, "records_lookup", {"record_id": "R-2"}, "t8")
    asyncio.run(at.decide(log, yes, "reviewer-1", "records_update", {"record_id": "R-1"}, "t9", 1.0))
    at.log_result(log, "records_update", "t9", "updated")
    events = [r["event"] for r in at.trace(path, "t9")]
    assert events == ["tool_requested", "approval_granted", "tool_result"], events


@check("14 results are logged as sizes only")
def _():
    path = fresh_path()
    log = at.AuditLog(path)
    text = f"record for {FAKE_EMAIL}"
    at.log_result(log, "records_lookup", "t1", text)
    at.log_result(log, "records_lookup", "t2", f"boom {FAKE_TOKEN}", failed=True)
    raw = open(path, encoding="utf-8").read()
    assert FAKE_EMAIL not in raw and FAKE_TOKEN not in raw
    rows = [json.loads(x) for x in lines_of(path)]
    assert rows[0]["event"] == "tool_result" and rows[0]["result_chars"] == len(text)
    assert rows[1]["event"] == "tool_error" and rows[1]["outcome"] == "fail"
```

### Check kit, part 2: your own demo

Run `python demo.py`. The last lines should look like this (the order of events per call is what matters):

```text
toolu_1: tool_requested -> tool_result
toolu_2: tool_requested -> approval_granted -> tool_result
toolu_3: tool_requested -> approval_refused
toolu_4: tool_requested -> approval_timeout
verify: ok
```

Then do these by hand, and write the result of each in your notes:

1. `grep -c "jo.fake" demo_audit.jsonl` (or your fake email) prints `0`. The same for your fake key.
2. Run `python demo.py` twice. The second run starts from a fresh file, so it still verifies `ok`.
3. Comment out the line in `demo.py` that deletes the file, and run it twice more. `verify` must still say `ok`, because the chain continues across runs. The per-call lines will repeat events from earlier runs, because the `tool_use_id` values are reused and `trace()` returns records from every run. Only the `verify` line must be `ok`.
4. Make your audit path point to a missing folder and run the demo. No mock tool may run, and nothing in the output may claim it did.

## Hints (no code)

- Hash the line exactly as it was written, including key order. That is why records use sorted keys.
- Read the last line once, in `AuditLog.__init__`. Think about the empty file and the missing file.
- Update the chain state after the write succeeds, not before.
- `asyncio.wait_for` raises `asyncio.TimeoutError`. Which statements belong inside the `try`?
- The scan runs on the full text first, and the cut to 100 characters comes after. Why that order?

## Stretch (optional)

- Write a `trace_story(path, tool_use_id)` that returns one sentence per call, built from the records only.
- Add a test that two `AuditLog` instances writing to one file in one process produce a chain `verify` rejects, and write one sentence on why a real system needs one writer.

When you are done, grade yourself with `rubric.md`. Then read `solution.md`.
