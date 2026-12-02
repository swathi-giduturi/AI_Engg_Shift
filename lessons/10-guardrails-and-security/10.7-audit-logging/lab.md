Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.7 Guided lab — build an audit log, then try to break it

**What you build:** the lesson's audit log in four files (`audit.py`, `audit_hooks.py`, `verify_audit.py`, a gate demo), step by step. You plant a fake secret and a fake email, tamper with the file, and make the disk "fail". Steps 1 to 8 run offline. Steps 9 and 10 attach the log to a real agent.

**Time:** about 90 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.**

- Steps 1 to 8 call no model and cost nothing.
- Steps 9 and 10 run a real agent. Each run is a few short model calls on your API account. Expect a very small total for three runs. The content team did not check current prices, so we cannot give a figure. Check the pricing page in the official docs and your usage page before you start. Skip steps 9 and 10 if you do not want any cost. You then miss the live checks listed at the end of the lesson.

All data in this lab is synthetic. Every "secret" and "email" is made up. Never put a real secret in a file.

---

## Step 0 — Setup

**Do this**

1. Check Python is 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   pip install claude-agent-sdk
   ```

   The SDK is needed from step 6 onward (it provides the permission result types). Steps 1 to 5 use only the standard library. The brief recorded version 0.2.189 as the latest. `on_failure="block"` needs v0.2.177 or later. Check yours:

   ```bash
   pip show claude-agent-sdk
   ```

3. Set an approver ID. This is a made-up name, not a secret, so a plain variable is fine.

   ```bash
   export APPROVER_ID="reviewer-1"
   ```

4. For steps 9 and 10 only: `ANTHROPIC_API_KEY` must be set in your shell, the way you learned in 1.6. Never write it into a file. The SDK does not load `.env` files.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**You should see:** Python 3.10+, an SDK version of 0.2.177 or higher, and (for steps 9 and 10) `key set`.

**Why:** the audit log is standard library code. Only the agent and the permission types need the SDK.

---

## Step 1 — The record writer, and one chain

**Do this.** Save `audit.py` exactly as in `lesson.md` section 5, Part 1. Then make one change: add the "where" field that OWASP asks for. Add this line under `AUDIT_PATH`:

```python
APP = "support-agent/0.1"
```

and change the `record = ...` line in `write_event` to:

```python
    record = {"ts": ts, "app": APP, "event": event, **fields, "prev": _prev_hash}
```

Now save `try_writer.py`:

```python
import os

import audit

if os.path.exists(audit.AUDIT_PATH):
    os.remove(audit.AUDIT_PATH)

audit.write_event("tool_requested", tool_use_id="toolu_demo1", tool_name="Bash",
                  args_summary=audit.summarize({"command": "echo hello"}))
audit.write_event("approval_granted", tool_use_id="toolu_demo1", tool_name="Bash",
                  approver=audit.pseudonym("reviewer-1"))
audit.write_event("tool_result", tool_use_id="toolu_demo1", tool_name="Bash",
                  outcome="returned", result_chars=6)
```

Run it, then read the file:

```bash
python try_writer.py
cat audit.jsonl
wc -l audit.jsonl
```

**You should see:** three lines, each one JSON object. Keys are in alphabetical order. The `ts` ends in `Z`. The first line has `"prev": "0000...0"` (64 zeros). The later lines have a different `prev`. The `command` shows only `{"len": 10, "sha256": "..."}`, not `echo hello`. The approver looks like `p_` plus 12 characters, not `reviewer-1`.

**Why:** the allow-list hides every value that is not named in `SAFE_FIELDS`. The pseudonym keeps the person's name out of the file. `sort_keys=True` makes the line identical every time, which the hash chain needs. Each line carries the hash of the line before it.

Check the chain by hand. This prints the fingerprint of line 1, which should equal the `prev` of line 2:

```bash
python -c "
import hashlib
lines = open('audit.jsonl').read().splitlines()
print(hashlib.sha256(lines[0].encode()).hexdigest())
print(lines[1].split('\"prev\": ')[1][:66])
"
```

**You should see:** the second line printed starts with the same 64 characters as the first (after a leading quote).

---

## Step 2 — Plant a fake secret and a fake email

**Do this.** Save `test_audit.py`:

```python
import audit

FAKE_TOKEN = "sk-FAKE1234567890"
FAKE_EMAIL = "jo.fake@example.test"

args = {
    "file_path": "/tmp/report.txt",
    "auth": FAKE_TOKEN,
    "password": "hunter2-FAKE",
    "note": f"customer {FAKE_EMAIL} asked for a refund",
}
out = audit.summarize(args)
for key, value in out.items():
    print(key, "->", value)

dumped = str(out)
assert FAKE_TOKEN not in dumped, "token leaked"
assert FAKE_EMAIL not in dumped, "email leaked"
assert "hunter2" not in dumped, "password leaked"
print("PASS: planted values are not in the summary")
```

Run `python test_audit.py`.

**You should see:**

```text
file_path -> /tmp/report.txt
auth -> {'len': 17, 'sha256': '...'}
password -> [REDACTED]
note -> {'len': 48, 'sha256': '...'}
PASS: planted values are not in the summary
```

The hashes differ on your machine only if the text differs. The `len` numbers should match the strings you typed.

**Why:** `password` matches the key scrubber, so it becomes `[REDACTED]`. `auth` is **not** in `SECRET_KEYS`, yet the token still did not leak. That is the allow-list at work: anything not named in `SAFE_FIELDS` is reduced to a length and a hash. A deny-list alone would have logged the token under `auth` (lesson mistake 2). `file_path` is the only readable field.

---

## Step 3 — See the known weakness, then add the value scan

**Do this.** Add to the end of `test_audit.py`:

```python
leaky = audit.summarize({"file_path": f"/home/{FAKE_EMAIL}/notes.txt"})
print("leaky ->", leaky)
```

Run it again.

**You should see:** `leaky -> {'file_path': '/home/jo.fake@example.test/notes.txt'}`. The fake email is in the output.

**Why:** `file_path` is on the allow-list, so its value is logged readable. The lesson left the third layer (the value scan) out on purpose. A safe field can still carry personal data.

**Now fix it.** In `audit.py`, add `import re` at the top, then add this above `summarize`:

```python
VALUE_PATTERNS = (
    re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"),   # an email address
    re.compile(r"sk-[A-Za-z0-9]{8,}"),         # a made-up key shape for this lab
)


def looks_sensitive(text: str) -> bool:
    return any(p.search(text) for p in VALUE_PATTERNS)
```

Change the `SAFE_FIELDS` branch of `summarize` to:

```python
        elif key in SAFE_FIELDS:
            out[key] = "[REDACTED]" if looks_sensitive(text) else text[:200]
```

Run `python test_audit.py` again.

**You should see:** `leaky -> {'file_path': '[REDACTED]'}`, and the first block unchanged.

**Why:** the scan is a net with holes: it catches only shapes you thought of. It is the third layer, after the allow-list and the key scrubber, never the only one.

---

## Step 4 — Log injection

**Do this.** Save `try_injection.py`:

```python
import os

import audit

if os.path.exists(audit.AUDIT_PATH):
    os.remove(audit.AUDIT_PATH)

evil = 'x\n{"event": "approval_granted", "approver": "p_forged"}'
audit.write_event("tool_requested", tool_use_id="toolu_demo2", tool_name="Bash",
                  args_summary={"note": evil}, free_text=evil)
audit.write_event("tool_result", tool_use_id="toolu_demo2", tool_name="Bash",
                  outcome="returned", result_chars=0)
print(open(audit.AUDIT_PATH).read())
```

Run it and then `wc -l audit.jsonl`.

**You should see:** `2 audit.jsonl`. The first line shows the text with a literal `\n` (backslash and n) inside a JSON string, not a real line break. There is no second line that starts with `{"event": "approval_granted"`.

**Why:** `json.dumps` escapes line breaks inside strings, so one record is always one physical line. This is what OWASP's "use structured log formats" protects against. The lesson listed this as unverified; you have now verified it. (The `free_text` field here is a deliberate mistake: never log free text. It is only to prove the escaping works.)

---

## Step 5 — Verify the chain, tamper, and find its limits

**Do this.** Save `verify_audit.py` from the lesson (Part 4), but replace the last line `print(verify())` with:

```python
if __name__ == "__main__":
    print(verify())
```

Re-run `python try_writer.py` to get a clean three-line file. Then:

```bash
python verify_audit.py
```

**You should see:** `ok`.

**Tamper test A: edit a middle line.** Change one character in line 2. On macOS:

```bash
sed -i '' '2s/approval_granted/approval_grantee/' audit.jsonl
python verify_audit.py
```

(On Linux, use `sed -i` without the `''`.)

**You should see:** `chain broken at line 3`.

**Why:** line 2 changed, so its hash changed, so line 3's stored `prev` no longer matches. The verifier reports the line *after* the edit.

**Tamper test B: delete the last line.** Re-run `python try_writer.py` for a clean file, then:

```bash
sed -i '' '$d' audit.jsonl
python verify_audit.py
wc -l audit.jsonl
```

**You should see:** `ok`, and `2 audit.jsonl`.

**Why:** nothing after the last line holds its hash, so removing it is invisible. This is the first limit listed at the end of lesson section 5. The other limit: someone who can rewrite the whole file can recompute every hash. The chain finds careless changes, not a determined attacker.

---

## Step 6 — The chain breaks on restart

**Do this.** Run `python try_writer.py` once (it deletes the file first, then writes 3 lines). Now run this without deleting:

```bash
python -c "
import audit
audit.write_event('tool_requested', tool_use_id='toolu_demo3', tool_name='Bash', args_summary={})
"
python verify_audit.py
```

**You should see:** `chain broken at line 4`.

**Why:** a new process starts `_prev_hash` at 64 zeros again, so line 4's `prev` does not match line 3 (lesson mistake 15). Nobody edited anything, yet the verifier fails. A real writer reads the last line at start-up. Leave this unfixed. Fixing it is part of `exercise.md`.

---

## Step 7 — The approval gate records every outcome

**Do this.** Save `gate_demo.py`. The top is new. Below the marker comment, paste the whole `can_use_tool` function from `lesson.md` section 5, Part 3 (the `APPROVER_ID` and `DENY_TEXT` lines too).

```python
import asyncio
import os
from types import SimpleNamespace

from claude_agent_sdk.types import PermissionResultAllow, PermissionResultDeny
# Same import as 10.6. If it fails on your SDK version, check the SDK reference in resources.md.

import audit
from audit import pseudonym, write_event

READ_ONLY = {"Read", "Glob", "Grep"}
APPROVAL_TIMEOUT_SECONDS = 1
RUN_ID = "lab-run"
AGENT = "support-agent"


async def always_yes(tool_name, shown):
    return True


async def always_no(tool_name, shown):
    return False


async def never_replies(tool_name, shown):
    await asyncio.sleep(3600)
    return True


# ---- paste APPROVER_ID, DENY_TEXT and can_use_tool from Part 3 below this line ----
# (delete the two lines "from audit import ..." and "from audit_hooks import ..." from the paste;
#  this file already defines what they gave you)


async def main():
    global APPROVER
    if os.path.exists(audit.AUDIT_PATH):
        os.remove(audit.AUDIT_PATH)
    for index, approver in enumerate((always_yes, always_no, never_replies), start=1):
        APPROVER = approver
        context = SimpleNamespace(tool_use_id=f"toolu_gate{index}")
        result = await can_use_tool("Bash", {"command": "rm /tmp/x.txt"}, context)
        print(type(result).__name__, "|", getattr(result, "message", ""))

asyncio.run(main())
```

Run it, then `python verify_audit.py` and read the file with `cat audit.jsonl`.

**You should see:** three results, in this order: `PermissionResultAllow`, then `PermissionResultDeny` with the "refused" message, then `PermissionResultDeny` with the "No reply" message (after about 1 second). Verify prints `ok`. The file has three lines: `approval_granted` (approver `p_...`), `approval_refused` (approver `p_...`, the same value), `approval_timeout` (approver `none`). Each has its own `tool_use_id`. `reviewer-1` appears nowhere in the file.

**Why:** the decision is written before the function returns. A refusal and a timeout are different events, and on a timeout nobody decided, so `approver` is `"none"`. This is a fake context object, so `tool_use_id` is yours. The 10.6 sources say the real SDK context carries `tool_use_id`; the live check in step 9 confirms it.

**Fail closed by hand.** Add one line before the loop in `main`: `audit.AUDIT_PATH = "/no_such_dir/audit.jsonl"`. Run again.

**You should see:** every result is `PermissionResultDeny` with the message "Audit log unavailable. The action was NOT run. Stop and report." Even the `always_yes` approver is denied.

**Why:** `open(...)` raised `FileNotFoundError`, a kind of `OSError`. The `except OSError` turned it into a deny. No record means no action. Remove the line when done.

---

## Step 8 — The hooks, called by hand

**Do this.** Save `audit_hooks.py` from `lesson.md` section 5, Part 2. Then save `try_hooks.py`:

```python
import asyncio
import os

import audit
import audit_hooks

if os.path.exists(audit.AUDIT_PATH):
    os.remove(audit.AUDIT_PATH)

base_input = {"session_id": "sess-demo", "tool_name": "Write",
              "tool_input": {"file_path": "/tmp/a.txt", "content": "jo.fake@example.test"}}


async def main():
    await audit_hooks.audit_request(base_input, "toolu_h1", None)
    await audit_hooks.audit_result({**base_input, "tool_response": "File created"}, "toolu_h1", None)
    await audit_hooks.audit_result(base_input, "toolu_h2", None)
    await audit_hooks.audit_failure({**base_input, "error": "permission denied for sk-FAKE1234567890"},
                                    "toolu_h3", None)

asyncio.run(main())
print(open(audit.AUDIT_PATH).read())
```

Run it.

**You should see:** four lines. The first is `tool_requested` with `file_path` readable and `content` as `len` and `sha256` (the email is not there). The second is `tool_result` with `result_chars` of 12. The third is `tool_result` with `result_chars` 0, because `tool_response` was missing and `.get` supplied an empty string. The fourth is `tool_error` with an `error_chars` number and no error text. `sk-FAKE` appears nowhere.

**Why:** hooks build records only from what they receive. Results and errors are logged as sizes, never text. A missing field does not stop the record being written. Now run `python verify_audit.py`: it should print `ok`.

**Bonus: the ordinary-log filter.** Save `filter_demo.py` with the `RedactFilter` code from `lesson.md` section 6, then add at the bottom:

```python
plain = logging.StreamHandler()
logger = logging.getLogger("demo")
logger.setLevel(logging.INFO)
logger.addHandler(plain)                 # no filter; this handler runs first
logger.info("user %s failed login", "jo.fake@example.test")
```

Run it. **You should see:** two lines. The first shows the email (the unfiltered handler on `demo`). The second shows `[EMAIL]`: the record also travels up to the root logger, whose handler is the one carrying `RedactFilter`. A filter on a handler redacts that handler's output. Because the filter changes the record in place, any handler that runs after it would see the changed text too, so keep the filter on the handler that writes the file you want protected, and check the order if you add more handlers.

---

## Step 9 — Live: one real run, approved (costs a little)

**Do this.** Save `live_run.py`. It assembles the 10.6 script and your audit hooks. Paste `can_use_tool` (with `APPROVER_ID` and `DENY_TEXT`) from lesson Part 3 where marked. Remove the two lesson imports from `audit` and `audit_hooks` that you already have at the top.

```python
import asyncio
import os

from claude_agent_sdk import ClaudeAgentOptions, HookMatcher, ResultMessage, query
from claude_agent_sdk.types import PermissionResultAllow, PermissionResultDeny
# Same import as 10.6. If it fails on your SDK version, check the SDK reference in resources.md.

from audit import pseudonym, write_event
from audit_hooks import AGENT, RUN_ID, audit_failure, audit_request, audit_result

READ_ONLY = {"Read", "Glob", "Grep"}
APPROVAL_TIMEOUT_SECONDS = 5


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
    os.environ.get("APPROVER_MODE", "yes")]

# ---- paste APPROVER_ID, DENY_TEXT and can_use_tool from Part 3 here ----


async def dummy_hook(input_data, tool_use_id, context):
    return {"continue_": True}


async def prompt_stream():
    yield {"type": "user", "message": {
        "role": "user", "content": "Create a test file in /tmp and then delete it"}}


async def main():
    options = ClaudeAgentOptions(
        can_use_tool=can_use_tool,
        hooks={
            "PreToolUse": [HookMatcher(matcher=None, hooks=[dummy_hook]),
                           HookMatcher(hooks=[audit_request], on_failure="block")],
            "PostToolUse": [HookMatcher(hooks=[audit_result])],
            "PostToolUseFailure": [HookMatcher(hooks=[audit_failure])],
        },
    )
    async for message in query(prompt=prompt_stream(), options=options):
        if isinstance(message, ResultMessage) and message.subtype == "success":
            print(message.result)

asyncio.run(main())
```

Delete old `audit.jsonl`, then run with an approving approver:

```bash
rm -f audit.jsonl
APPROVER_MODE=yes python live_run.py
python verify_audit.py
cat audit.jsonl
```

**You should see:** the agent creating and deleting a file in `/tmp`, and `ok` from the verifier. In `audit.jsonl`, for each risky call, a `tool_requested` record, an `approval_granted` record and a `tool_result` (or `tool_error`) record. Your exact calls may differ, because the model chooses them.

**Now answer these from the file. Write the answers down.** They confirm, on your SDK version, facts the 10.6 sources state.

1. Does the `tool_use_id` in each `approval_granted` record equal the one in the `tool_requested` record for the same call? (Expected: yes, because 10.6 sources say the `can_use_tool` context carries `tool_use_id`. If `approval_*` records show `null`, your SDK version differs: write that down.)
2. Is `result_chars` above 0 in `tool_result` records? (If always 0, `tool_response` may not reach the Python callback.)
3. Did the real `Bash` or `Write` command text appear anywhere in the file? It should not.
4. Run `grep -c tool_use_id audit.jsonl` and compare with the line count. Every line should have one.

**Why:** this is the one place where the real SDK shows what its hooks and context contain. Your answers confirm whether the join key works in your version.

---

## Step 10 — Live: refusal, no reply, and a failed write (costs a little)

**Do this.** Run each of these. Run `rm -f audit.jsonl` between them so the files stay short.

```bash
rm -f audit.jsonl; APPROVER_MODE=no python live_run.py; cat audit.jsonl
rm -f audit.jsonl; APPROVER_MODE=silent python live_run.py; cat audit.jsonl
```

**You should see (refusal):** `tool_requested` followed by `approval_refused`, and no `tool_result` for that `tool_use_id`. The agent's final message says it could not do the task. If you see a `tool_result` after a refusal, the lesson's claim is wrong for your version: write down what you saw.

**You should see (no reply):** after about 5 seconds, `tool_requested` followed by `approval_timeout` with `approver` set to `none`.

**Now the fail-closed test.** Add this line at the top of `main()` in `live_run.py`:

```python
    import audit; audit.AUDIT_PATH = "/no_such_dir/audit.jsonl"
```

Run `APPROVER_MODE=yes python live_run.py`. Then look in `/tmp` for the file the agent was asked to create.

**You should see:** the pre-call audit write fails, and (because of `on_failure="block"`) the tool does not run. Your application may receive a warning tagged `hook_callback_failed`. No test file is created in `/tmp`. If a file *is* created, the block did not work for your version. Check the hooks docs and write down what you saw. Remove the added line when done.

**Why:** a failing hook fails open by default. `on_failure="block"` is the only thing making this a real audit gate.

---

## Finish

1. Keep `audit.py`, `audit_hooks.py`, `verify_audit.py` and `live_run.py`. Lab 10 (12.3 and 15.3 later) reuse them. Delete `audit.jsonl` test files.
2. Leave the virtual environment with `deactivate`.
3. Answer the three "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.

**Checklist: you have seen each of these with your own eyes**

- [ ] A hash chain: each line's `prev` equals the hash of the line before.
- [ ] A fake secret under an unlisted key (`auth`) hidden by the allow-list.
- [ ] A fake email in an allow-listed field leaking, then hidden by the value scan.
- [ ] A line break in a value staying on one line.
- [ ] A tampered middle line reported, and a deleted last line not reported.
- [ ] The chain breaking when the program restarts.
- [ ] Three outcomes recorded: granted, refused, timeout (approver `none`).
- [ ] A failed audit write turning an approval into a deny.
- [ ] (Live) What the real SDK context and hooks contain, written down (confirming 10.6).
- [ ] (Live) A blocked tool when the audit write fails.
