# 10.7 Audit logging: cheat sheet

**What it is:** a dedicated, structured log that answers "who approved what, when, and what did the agent do", while keeping secrets and personal data out.

**Maturity:** logging principles = **Established** (OWASP, OpenSSF). Agent hook events and fields = **Emerging** (check the hooks page when you build). Ratings are the brief's judgement. All code is a learning prototype, **not run by the content team**.

## 1. Key terms

| Term | Meaning |
|---|---|
| Audit log | Log kept to answer "who is responsible"; fixed schema, longer retention, restricted readers |
| When / where / who / what | OWASP's four questions for every event |
| Actor | The agent that asked for the tool call |
| Approver | Person who decided at the 10.6 gate; `"none"` if nobody replied |
| Event / record | One thing that happened / the one log line describing it |
| `tool_use_id` | SDK ID that correlates `PreToolUse` and `PostToolUse` for one call; joining the approval record too is unverified, confirm in the lab |
| `args_summary` | Tool input cut down to safe fields, lengths and hashes |
| Redaction | Replace a value with a marker such as `[REDACTED]` |
| Hash | Fixed fingerprint of a value; cannot be read back |
| Pseudonymization | Stable stand-in for a person (e.g. `p_3ab9...`) |
| Allow-list / deny-list | Only listed is permitted / only listed is blocked |
| PII | Data that points to a real person |
| JSON Lines | One JSON object per line |
| Log injection | Crafted text in logged data that forges or misleads log lines |
| Hash chain | Each record stores the hash of the previous line (tamper evidence) |
| Fail open / closed | On failure the action goes ahead / is blocked |
| Retention | Minimum and maximum time to keep the log |

## 2. How it works

1. Claude asks for a tool call.
2. `PreToolUse` audit hook gets `tool_name`, `tool_input`, `session_id`, `tool_use_id`.
3. Hook summarizes args (safe fields readable, rest = length + hash, secret keys = `[REDACTED]`).
4. Hook appends `tool_requested`, returns `{}` (no decision). Write fails -> `on_failure="block"` -> tool does not run.
5. Approval gate (10.6) shows the request; person says yes / no / silence.
6. Gate appends `approval_granted` / `approval_refused` / `approval_timeout` (approver = stand-in, or `"none"`) **before** returning allow or deny.
7. If allowed, tool runs; `PostToolUse` appends `tool_result`, or `PostToolUseFailure` appends `tool_error` (size only, no content).
8. Each record stores the hash of the previous line; `verify` walks the chain.

```text
tool_requested    tool_use_id=X  actor=support-agent  args_summary={...}
approval_granted  tool_use_id=X  approver=p_3ab9...
tool_result       tool_use_id=X  outcome=returned     result_chars=42
```

Requested with no result = did not complete, with a refusal or timeout record beside it saying why (content team reasoning; confirm in the lab that no result event is written for a denied call).

Record fields: `ts` (UTC), `run_id`, `session_id`, `tool_use_id`, `actor`, `approver`, `event`, `tool_name`, `args_summary`, `outcome`, `prev`.
Events: `tool_requested`, `approval_granted`, `approval_refused`, `approval_timeout`, `tool_result`, `tool_error`.

## 3. Syntax and commands

Install: `pip install claude-agent-sdk` (in a venv) or `uv add claude-agent-sdk`; needs Python 3.10+, `ANTHROPIC_API_KEY` in the environment (no `.env` auto-load).

Hook callback and registration (no matcher = runs for every tool):

```python
async def audit_request(input_data, tool_use_id, context):
    write_event("tool_requested", **base(input_data, tool_use_id),
                args_summary=summarize(input_data["tool_input"]))
    return {}

options = ClaudeAgentOptions(hooks={
    "PreToolUse": [HookMatcher(hooks=[audit_request], on_failure="block")],
    "PostToolUse": [HookMatcher(hooks=[audit_result])],
    "PostToolUseFailure": [HookMatcher(hooks=[audit_failure])],
})
```

Summarizer (allow-list + key scrubber + hash):

```python
for key, value in args.items():
    text = str(value)
    if any(word in key.lower() for word in SECRET_KEYS):
        out[key] = "[REDACTED]"
    elif key in SAFE_FIELDS:
        out[key] = text[:200]
    else:
        out[key] = {"len": len(text), "sha256": fingerprint(text)[:12]}
```

Writer (append mode, one line, hash chain, UTC):

```python
ts = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
record = {"ts": ts, "event": event, **fields, "prev": _prev_hash}
line = json.dumps(record, sort_keys=True)
with open(AUDIT_PATH, "a", encoding="utf-8") as f:
    f.write(line + "\n")
_prev_hash = fingerprint(line)
```

Gate: write the decision, fail closed on `OSError`:

```python
except asyncio.TimeoutError:
    event, who = "approval_timeout", "none"
try:
    write_event(event, run_id=RUN_ID, actor=AGENT, approver=who,
                tool_name=tool_name, tool_use_id=getattr(context, "tool_use_id", None))
except OSError:
    return PermissionResultDeny(message="Audit log unavailable. The action was NOT run. Stop and report.")
```

Imports: `from claude_agent_sdk import ClaudeAgentOptions, HookMatcher`; `from claude_agent_sdk.types import PermissionResultAllow, PermissionResultDeny`.

Verify the chain (genesis = 64 zeros; mismatch -> `chain broken at line N`):

```python
if json.loads(line)["prev"] != prev:
    return f"chain broken at line {number}"
prev = hashlib.sha256(line.encode()).hexdigest()
```

Other: async hook output `{"async_": True, "asyncTimeout": 30000}`; MCP tool names `mcp__<server>__<action>` (regex `^mcp__`); ordinary logs: `logging.Formatter.converter = time.gmtime`; failed-hook warning tag `hook_callback_failed`.

Python hook events: `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, plus `UserPromptSubmit`, `Stop`, `SubagentStart`, `SubagentStop`, `PreCompact`, `Notification`. TypeScript-only: `SessionStart`, `SessionEnd`, `PermissionDenied`, `StopFailure`, `PostCompact`.

## 4. Decision rules

- Use an **allow-list** (names, sizes, hashes) when choosing what to log, not a deny-list: it fails safe, a deny-list only catches names you thought of.
- Layer the defence: allow-list first, key scrubber second, value scan third.
- Use `on_failure="block"` on `PreToolUse` for risky actions, not async: async output cannot block or modify.
- Async hook is fine for low-risk or read-only tools, not risky ones.
- Register audit hooks with **no matcher**, not `Write|Edit`: a narrow matcher misses the same change made through `Bash`.
- Give refusal and timeout **separate events**, not one: different facts, different follow-up.
- Build records from real hook inputs and results, not from the model's summary.
- Use a separate audit file/store, not the debug log: fixed schema, longer retention, restricted readers.
- Use traces (9.5) for debugging, not the audit log.
- Log a field only if the law or policy allows it ("Never log data unless it is legally sanctioned").
- A `PermissionRequest` hook can record decisions but its input has no `tool_use_id`, so joining is harder.
- Use SDK telemetry beside, not instead of, your own file: you do not control its schema.

## 5. Common mistakes

- Logging raw tool input -> pass every `tool_input` through the summarizer.
- Deny-list only -> hide by default, allow-list the few readable fields.
- Logging the whole tool result -> log size (`result_chars`) or a capped summary.
- Audit hook fails open -> `on_failure="block"` (SDK v0.2.177+).
- Async pre-call audit hook -> use a normal blocking hook for risky tools.
- Narrow matcher -> no matcher.
- Only approvals recorded -> write a record for every gate outcome.
- Approver named on timeout -> set `approver` to `"none"`.
- No joining ID -> `tool_use_id` in every record (confirm in the lab that the approval record's ID matches the hook's).
- Record built from model prose -> build from hook inputs only.
- Free-text lines (forgeable via line breaks) -> JSON, one object per line, sanitize event data.
- Local-time stamps -> UTC, clocks synchronized.
- Email as approver -> stable stand-in, mapping kept elsewhere with tighter access.
- Chain restarts at zeros each run -> read the last line's hash at start-up.
- `extra` key missing from format string drops a message silently -> supply every key, or use a filter.
- DEBUG on in live deployment -> set levels in deployment config.

## 6. Numbers and limits

- `on_failure="block"` needs Python Agent SDK **v0.2.177+** (sdk-hooks).
- Python **3.10+** for the SDK; latest package version the brief saw: **0.2.189** (PyPI, checked 2026-11-25).
- Returning a replacement `LogRecord` from a filter needs Python **3.12+** (python-logging).
- Genesis `prev` = 64 zeros; hash fingerprints cut to 12 hex chars; readable fields cut to 200 chars.
- Async hook example timeout: `30000` (sdk-hooks).
- Retention: a minimum and a maximum ("must not be destroyed before... must not be kept beyond"); actual period not stated, belongs to 15.3 (OWASP).
- Chain limits: does not detect removal of the **last** lines; does not stop a full rewrite with recomputed hashes; no retention in the prototype.
- Not verified, check in the lab: whether `tool_response` reaches the Python `PostToolUse` callback; which hook fires on a failed call; whether `on_failure="block"` blocks on `OSError`; whether `can_use_tool`'s `tool_use_id` equals the hook's; whether any post event fires for a denied call; whether `json.dumps` keeps one line with embedded line breaks.

## 7. Interview one-liners

- **Who approved the delete, and did it run?** Filter the audit log by `tool_use_id`: `tool_requested`, then `approval_granted` (stand-in ID), then `tool_result`. No result record plus a refusal or timeout record means it did not run.
- **What must stay out, and how?** Secrets, session IDs, disallowed personal data. Allow-list first, key scrubber, value scan, pseudonymize people, cap sizes, and test with a planted fake secret and email.
- **Audit write fails mid-run?** Default is fail open (warning `hook_callback_failed`, action goes ahead). Want fail closed: `on_failure="block"` on `PreToolUse` and a hand-written deny in the gate. Async cannot block.
- **Is it tamper-proof?** No. A hash chain detects edits or deletions in the middle only. Real protection is read-only copies, restricted reviewed access, secure transmission. A prototype is not legal evidence.
- **Why not just use telemetry or `logging`?** Use them for operations, but you do not control telemetry's schema, and a missing `extra` key can silently drop a `logging` message. Write a fixed-field audit file directly.

## 8. Links

- OWASP Logging Cheat Sheet (Essential, 30 min): https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
- Agent SDK hooks (Essential, 30 min): https://code.claude.com/docs/en/agent-sdk/hooks
- OpenSSF pyscg-0019 Exclude Sensitive Data From Logs (Essential, 10 min): https://best.openssf.org/Secure-Coding-Guide-for-Python/06_logging/pyscg-0019/

## 9. Explain it back

Answer in your own words, without looking at the lesson.

1. An auditor asks who approved Tuesday's delete and whether it ran. Which records do you look for, which event wrote each, what field joins them, and how does the file differ if the approver refused or never replied?
2. A tool input has an API token under the key `auth` and an email inside a `note` field. What does the summarizer do to each? Why is an allow-list safer than a deny-list, what does the auditor lose, and how do you test that neither value reached the file?
3. The disk is full and the audit write raises an error. What does the SDK do by default, why is that dangerous, which setting changes it, why can an async hook not give the same protection, and what can the hash chain prove or not prove?
