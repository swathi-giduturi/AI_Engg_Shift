# 10.7 Audit logging

**Outcome:** you can add an audit log that answers "who approved what, when, and what did the agent do", and keeps secrets and personal data out of it.

**Maturity:** two labels apply.

- The logging principles are **Established**: record who, what, when and where; use structured logs; keep secrets out; protect and retain the log. OWASP and OpenSSF publish them, and they are older than agents. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html), [openssf](https://best.openssf.org/Secure-Coding-Guide-for-Python/06_logging/pyscg-0019/))
- The agent-specific part is **Emerging**: hook events and their fields on the Agent SDK change often. The hooks page lists several events that exist only in TypeScript, and options that need a minimum version. Check the page when you build. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

These ratings are the brief's judgement.

**Cost note:** the audit log itself needs only the Python standard library and costs nothing. (This is a team choice, not a documented requirement.) Running an agent to produce events calls a model, which has a small cost billed to your API account. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))

---

## 1. Why this matters

**In the job description**

- **R5** — "Implement guardrails: permission models, sandboxing, human-in-the-loop approvals, audit logging, and least-privilege tool access." Audit logging is named in this line. This lesson is where you build it.
- **R10** — "Partner with security, legal, and compliance teams to ensure agents meet data-handling and regulatory requirements." The audit log is the evidence those teams ask for. What you keep out of the log is a data-handling decision they will review.
- **P6** — "Experience in a regulated industry (healthcare, finance, life sciences) where data privacy, auditability, and compliance are critical." "Auditability" means someone can reconstruct afterwards what happened and who was responsible. This lesson builds the record that makes it possible.

**In real systems**

In 10.6 you built an approval gate. It printed lines such as `DECISION approved Bash`. That lesson said the print was a placeholder and that 10.7 would turn it into a real audit log.

A print line vanishes when the terminal closes. Six weeks later someone asks: "Who approved the deletion of that record, and what exactly did the agent run?" You need a record that is still there, that can be trusted, and that does not itself leak passwords or customer data.

The Agent SDK docs list this as a use of hooks: "Log and audit tool calls for compliance, debugging, or analytics". ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

Later topics build on this one: Lab 10 (the hardened agent needs an audit log), 12.3 (Project 3 must deliver an audit log sample) and 15.3 (compliance and data handling). Keep your code.

---

## 2. Prerequisites

You need two earlier topics.

- **10.6 Human-in-the-loop approvals.** You must have the `can_use_tool` approval gate with its three outcomes: approved, refused, and no reply. You must know that `PreToolUse` hooks run first in the permission order and that the gate runs last. This lesson records what that gate decides.
- **9.5 Observability: structured logs, traces, metrics.** You must know what a structured log is (one JSON object per line) and why every line carries a shared ID. An audit log is a structured log with a stricter purpose.

Through those two you also have:

- **6.2 and 4.4** — writing a hook as a Python function inside an SDK agent. In 6.2 you wrote a hook that logs each tool call as one JSON line, joined by `tool_use_id`.
- **1.6** — secrets must never appear in code, logs or error text.
- **1.4** — async code.

Setup: Python 3.10 or later, `pip install claude-agent-sdk` inside a virtual environment (or `uv add claude-agent-sdk`), and `ANTHROPIC_API_KEY` set in the environment. The SDK does not load `.env` files automatically. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart)) The latest package version the brief saw was 0.2.189. ([pypi](https://pypi.org/project/claude-agent-sdk/))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What an audit log is

A **log** is a record a program writes about what it did. An **audit log** is a log kept to answer questions of responsibility: who did what, when, and with whose approval.

You already have other logs. Here is how the audit log differs. (This comparison is content team advice.)

| | Debug or trace log (9.5) | Audit log (this lesson) |
|---|---|---|
| Question | Why did this run fail? | Who is responsible for this action? |
| Reader | An engineer | An auditor, a security or compliance reviewer |
| Shape | Can change freely | A fixed set of fields (a **schema**) |
| Kept for | A short time | A defined, usually longer, time |
| Who may read it | The team | A restricted group |

Content team advice: do not mix the audit log with debug or trace logs. Keep it in its own file or store.

### 3.2 The four questions: when, where, who, what

The OWASP Logging Cheat Sheet says application logs must record "when, where, who and what" for each event. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))

| Question | What OWASP asks for |
|---|---|
| **When** | "Log date and time (international format)", plus an interaction identifier that links related events from one user action. |
| **Where** | An application identifier (for example name and version), host address, service, and the page or entry point. |
| **Who** | The source address and "User identity (if authenticated or otherwise known)", for example a database primary key or a username. |
| **What** | Event type, severity and description. An optional "Result status" says whether the action succeeded, for example "Success, Fail, Defer". |

Source: [owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).

Two details about "when". OWASP separates the time an event happened from the time it was logged: "the event timestamp may be different to the time of logging". It also says "Synchronize time across all servers and devices." ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)) The page does not mention UTC. Storing the timestamp in UTC is content team advice.

### 3.3 An agent has two "who"s

In an ordinary application, "who" is the logged-in user. In an agent system there are two actors, and the audit log needs both. (This split is content team advice.)

- The **actor**: the agent that asked for the tool call.
- The **approver**: the person who said yes or no at the 10.6 gate. When nobody decided, the value is `"none"`.

The outcome of this topic has three parts. Each maps to an event you will write:

| Part of the question | Event that answers it |
|---|---|
| "what did the agent do" | The tool request and the tool result |
| "who approved what" | The approval decision |
| "when" | The timestamp on every event |

### 3.4 Events, records and the joining ID

An **event** is one thing that happened. A **record** is the one log line that describes it.

One risky tool call produces several events: the agent requested it, a person decided, the tool returned. To read them as one story you need a shared ID in each record.

The SDK gives you one. Every hook callback receives a `tool_use_id`, which "correlates `PreToolUse` and `PostToolUse` events for the same tool call". ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks)) This is the interaction identifier OWASP asks for.

Content team advice: use these event names and fields.

| Event | Written when |
|---|---|
| `tool_requested` | The agent asks for a tool call |
| `approval_granted` | The person approved |
| `approval_refused` | The person refused |
| `approval_timeout` | Nobody replied in time |
| `tool_result` | The tool returned |
| `tool_error` | The tool failed |

Fields in each record: `ts` (UTC timestamp), `run_id`, `session_id`, `tool_use_id`, `actor`, `approver`, `event`, `tool_name`, `args_summary`, `outcome`.

Two of these fields are new:

- `run_id` is one ID per run of your program.
- `args_summary` is the tool input reduced to safe fields, lengths and hashes. Section 3.7 explains how.

Where a field holds a "stand-in" for a person (`approver`), it means a pseudonym: a stable replacement for their identity, defined in 3.7.

Record refusals and timeouts too. Content team advice: those are what an auditor asks about.

### 3.5 Record what happened, not what the agent said happened

A model can state false things (1.7). Its final summary may say "I deleted the file" when the call was refused.

Content team advice: build each record from the real tool input and the real result that the hook receives. Never build it from the model's own description of its work.

### 3.6 What must stay out

An audit log is read by more people, and kept for longer, than most data. So a secret in the audit log is a leak that lasts.

OWASP's rule is "Never log data unless it is legally sanctioned." Its exclusion list includes "Authentication passwords", "Encryption keys and other primary secrets", and "Session identification values (consider replacing with a hashed value if needed to track session specific events)". ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)) The brief saw this list only as excerpts, so it may hold more items.

**PII** means personally identifiable information: data that points to a real person, such as a name, an email address or a birth date. OWASP says sensitive personal data and some forms of PII should usually not be recorded directly. They should be removed, masked, sanitized, hashed or encrypted. For non-sensitive personal data such as names, phone numbers and email addresses, it says: "Consider using personal data de-identification techniques such as deletion, scrambling or pseudonymization of direct and indirect identifiers where the individual's identity is not required, or the risk is considered too great." ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))

The OpenSSF rule "Exclude Sensitive Data From Logs" says the same for Python: do not log passwords or credit card numbers, and encrypt or anonymize personal information such as usernames and birth dates before it reaches logs. Its bad example logs `"User %s login attempt: password=%s, security answer=%s"`. Its good example logs `"User %s login attempt"`. ([openssf](https://best.openssf.org/Secure-Coding-Guide-for-Python/06_logging/pyscg-0019/))

Why is this harder for an agent? Because tool inputs are written by the model, and tool results come from outside. A `Bash` command can contain a token. A file the agent reads can contain customer emails. You do not control what flows through.

### 3.7 Terms and layers for keeping data out

Four terms first, one at a time. Then five layers that use them.

- **Redaction**: replacing a value with a marker such as `[REDACTED]`.
- **Hash**: a fixed-length fingerprint computed from a value. The same value always gives the same hash, and the value cannot be read back from it.
- **Pseudonymization**: replacing a person's identity with a stable stand-in, such as a hash or an internal ID. The same person always gets the same stand-in, so you can still follow their actions.
- **Allow-list**: a list of what is permitted. Everything else is refused. The opposite is a **deny-list**: a list of what is forbidden, where everything else passes.

Content team advice, in layers:

1. **Allow-list first.** Log argument names, sizes and hashes of values. Log a raw value only for fields you have decided are safe.
2. **A key-based scrubber second.** If an argument's name looks like `password`, `token`, `api_key` or `authorization`, redact it.
3. **A value scan third.** Look for known secret patterns inside values.
4. **Pseudonymize people.** Keep the mapping from stand-in to real person somewhere else, with tighter access.
5. **Cap sizes.** Never log full tool results, full model prompts or retrieved documents.

Why allow-list first? A deny-list only catches the secrets you thought of. An allow-list fails safe: an unexpected field is hidden by default. (Content team reasoning.)

### 3.8 Structured format and log injection

**Log injection** is an attack where someone puts crafted text into data that will be logged, so that the log shows false or misleading lines. In an agent, a web page or a file the agent reads could carry such text.

OWASP's guidance: "Do not use unstructured text log formats." "Instead, use structured log formats, such as JSON." And "Perform sanitization on all event data to prevent log injection attacks". ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))

Content team advice: write one JSON object per line. This format is called **JSON Lines**. You met it in 6.2 and 9.5.

### 3.9 Protecting the log itself

A log that anyone can edit proves nothing. OWASP asks for four things. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))

- "Build in tamper detection so you know if a record has been modified or deleted".
- "Store or copy log data to read-only media as soon as possible".
- "The privileges to read log data should be restricted and reviewed periodically".
- Over untrusted networks, "use a secure transmission protocol".

OWASP does not prescribe a method for tamper detection. For a learning build, the content team suggests a **hash chain**: each record stores the hash of the record before it. Change or remove a line in the middle and the next line's stored hash no longer matches.

### 3.10 Retention

**Retention** is how long you keep the log. OWASP says logs "must not be destroyed before the duration of the required data retention period" and "must not be kept beyond this time." ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))

So there is a minimum and a maximum. The actual period comes from law and company policy. The brief did not look for a legal rule; that belongs to topic 15.3.

### 3.11 Where the events come from: hooks

You know hooks from 4.4 and 6.2. A short reminder of the parts this lesson uses.

Agent SDK hooks are callbacks that run on agent events. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks)) The events available in Python that matter here:

| Event | Fires | Use in the audit log |
|---|---|---|
| `PreToolUse` | On a tool call request. Can block or modify. | Write `tool_requested`. |
| `PostToolUse` | With the tool result. The docs' example use is "Log file changes to an audit trail". | Write `tool_result`. |
| `PostToolUseFailure` | On a tool failure. | Write `tool_error`. |
| `PermissionRequest` | When a tool call needs a permission decision. | An alternative place to record a decision (section 7). |

Source: [sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks). Other Python events are `UserPromptSubmit`, `Stop`, `SubagentStart`, `SubagentStop`, `PreCompact` and `Notification`. `SessionStart`, `SessionEnd`, `PermissionDenied`, `StopFailure` and `PostCompact` are TypeScript-only in the SDK table.

A hook callback takes three arguments: `input_data`, `tool_use_id` and `context`. All inputs share `session_id`, `cwd` and `hook_event_name`. Tool events add `tool_name` and `tool_input`. In Python, `context` is "reserved for future use". ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

Returning `{}` from a `PreToolUse` hook means no decision. An audit hook observes; it does not decide. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

### 3.12 Failing open and failing closed

You met these words in 10.6. They matter again here.

By default a failing hook **fails open**: "if a callback throws or returns output that fails validation, the action goes ahead". Your application gets a warning whose `tag` is `hook_callback_failed`. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

Think about what that means for an audit hook. The disk is full, the write raises an error, and the risky tool runs anyway with no record.

To block instead, set `on_failure="block"` on the `HookMatcher`. This needs Python Agent SDK v0.2.177 or later. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

Content team advice: make the audit logger fail closed for risky actions. If the record cannot be written, the tool does not run.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant A as Agent (Claude)
    participant H as Audit hooks
    participant G as Approval gate (10.6)
    participant P as Approver (person)
    participant T as Tool
    participant L as audit.jsonl (append-only)

    A->>H: PreToolUse: tool_name, tool_input, tool_use_id
    H->>L: tool_requested (args summarized, secrets removed)
    Note over H,L: write fails -> on_failure="block" -> tool does not run
    A->>G: can_use_tool
    G->>P: show the exact request
    P-->>G: yes / no / silence
    G->>L: approval_granted / approval_refused / approval_timeout
    G-->>A: allow or deny
    A->>T: run (only if allowed)
    T-->>H: PostToolUse or PostToolUseFailure, same tool_use_id
    H->>L: tool_result / tool_error (size only, no content)
```

Sources: hook events and `tool_use_id` from [sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks). The order "hooks first, gate last" is from 10.6, section 3.7. The event names and the file are the content team's design.

### What one record looks like

```text
{"actor": "support-agent", "args_summary": {"command": {"len": 18, "sha256": "9f2c41d0a7b3"}},
 "event": "tool_requested", "prev": "<hash of the previous line>", "run_id": "...",
 "session_id": "...", "tool_name": "Bash", "tool_use_id": "toolu_...", "ts": "2026-11-26T09:14:03Z"}
```

Illustration made up by the content team to show the shape. It is one line in the real file. The values are invented.

### The three records of one approved call

```text
tool_requested    tool_use_id=X  actor=support-agent  tool_name=Bash  args_summary={...}
approval_granted  tool_use_id=X  approver=p_3ab9...   tool_name=Bash
tool_result       tool_use_id=X  outcome=returned     result_chars=42
```

Filter the file on one `tool_use_id` and you can read who approved what, when, and what the agent did.

### Step by step

1. **Claude asks for a tool call.** For example `Bash` with a delete command.
2. **The `PreToolUse` audit hook runs.** It receives `tool_name`, `tool_input`, `session_id` and `tool_use_id`. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
3. **The hook summarizes the arguments.** Safe fields stay readable. Other values become a length and a hash. Secret-looking keys become `[REDACTED]`. (Content team design.)
4. **The hook appends a `tool_requested` record** and returns `{}`, so it makes no permission decision. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
5. **If the write fails, the call is blocked,** because the matcher has `on_failure="block"`. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
6. **Other `PreToolUse` hooks run too.** Matching hooks run in parallel and finish in no fixed order, so each hook must act independently. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks)) The audit hook cannot know whether another hook denied the call. That is why the event is named `tool_requested`, not "tool ran".
7. **The approval gate runs** for calls that reach it (10.6). It shows the request, waits with its timeout, and gets yes, no or silence.
8. **The gate appends the decision** as its own record: `approval_granted`, `approval_refused` or `approval_timeout`, with the approver's stand-in ID. (Content team design.)
9. **If allowed, the tool runs.**
10. **The `PostToolUse` hook runs** with the same `tool_use_id`. It appends `tool_result`. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks)) On a failure, `PostToolUseFailure` runs and appends `tool_error`.
11. **Each record stores the hash of the record before it.** A verifier can later walk the file and check the chain. (Content team design.)

A call that was requested but has no `tool_result` or `tool_error` record did not complete. With a refusal or timeout record beside it, you know why. (Content team reasoning. Confirm in the lab that no result event is written for a denied call.)

---

## 5. Small working example

Four short parts. Part 1 and Part 4 use only the standard library. Parts 2 and 3 attach the log to an SDK agent.

### Part 1 — the record writer (learning prototype)

Save as `audit.py`.

```python
import hashlib
import json
import time

AUDIT_PATH = "audit.jsonl"
SECRET_KEYS = ("password", "token", "api_key", "authorization", "secret")
SAFE_FIELDS = ("file_path",)   # allow-list: logged readable, cut to 200 characters
_prev_hash = "0" * 64


def fingerprint(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


def pseudonym(person_id: str) -> str:
    return "p_" + fingerprint(person_id)[:12]


def summarize(args: dict) -> dict:
    out = {}
    for key, value in args.items():
        text = str(value)
        if any(word in key.lower() for word in SECRET_KEYS):
            out[key] = "[REDACTED]"
        elif key in SAFE_FIELDS:
            out[key] = text[:200]
        else:
            out[key] = {"len": len(text), "sha256": fingerprint(text)[:12]}
    return out


def write_event(event: str, **fields) -> None:
    global _prev_hash
    ts = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    record = {"ts": ts, "event": event, **fields, "prev": _prev_hash}
    line = json.dumps(record, sort_keys=True)
    with open(AUDIT_PATH, "a", encoding="utf-8") as f:
        f.write(line + "\n")
    _prev_hash = fingerprint(line)
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team from section 7 of the brief (team advice). There is no docs sample for this file. Using only the standard library modules `json`, `hashlib` and `time` is a team choice, not a documented requirement. The exact standard-library calls used here are not documented in the brief; see the list at the end of this lesson.

**What each important part does**

- `AUDIT_PATH` names the audit file. It is separate from any debug or trace log.
- `open(AUDIT_PATH, "a", ...)` opens the file in append mode. New records go at the end. The program never rewrites old ones.
- `SECRET_KEYS` is the key-based scrubber: the second layer from section 3.7. Any argument whose name contains one of these words is replaced by `[REDACTED]`.
- `SAFE_FIELDS` is the allow-list: the first layer. Only these argument names are logged in readable form, and they are cut to 200 characters. A path can still contain a person's name. Deciding what goes on this list is a judgement you must defend.
- Everything else becomes `{"len": ..., "sha256": ...}`. The auditor sees that a `command` argument existed and how long it was, but not its text. If someone later claims "the command was X", you can hash X and compare.
- `pseudonym` turns a person's ID into a stable stand-in such as `p_3ab9...`. The same person always gets the same stand-in. OWASP names pseudonymization as a technique to consider. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))
- `time.gmtime()` gives the time in GMT, so the stored timestamp does not depend on the machine's local time zone. ([python-logging](https://docs.python.org/3/library/logging.html) mentions `time.gmtime` for the same purpose.)
- `json.dumps(record, sort_keys=True)` writes the record as one JSON object. This is the structured format OWASP asks for. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))
- `"prev": _prev_hash` and the last line build the hash chain. Each record carries the fingerprint of the line before it. The first record carries 64 zeros.
- `write_event` has no `await` inside it. From 1.4: two async hooks cannot switch in the middle of it, so two records cannot be mixed inside one process.

**Known weaknesses, left in on purpose**

- There is no value scan (the third layer). A token inside a `file_path`, or an email inside any safe field, would be logged readable.
- A hash of a short or guessable value can be reversed by hashing guesses and comparing. This applies to `pseudonym` and to short arguments. (Content team judgement, not from the docs.)
- `_prev_hash` starts at zeros every time the program starts. A second run appends to the same file and breaks the chain at its first line. A real writer reads the last line of the file at start-up.

### Part 2 — the audit hooks (learning prototype)

Save as `audit_hooks.py`.

```python
import uuid

from claude_agent_sdk import ClaudeAgentOptions, HookMatcher

from audit import summarize, write_event

RUN_ID = str(uuid.uuid4())
AGENT = "support-agent"


def base(input_data, tool_use_id):
    return {"run_id": RUN_ID, "session_id": input_data["session_id"],
            "tool_use_id": tool_use_id, "actor": AGENT,
            "tool_name": input_data["tool_name"]}


async def audit_request(input_data, tool_use_id, context):
    write_event("tool_requested", **base(input_data, tool_use_id),
                args_summary=summarize(input_data["tool_input"]))
    return {}


async def audit_result(input_data, tool_use_id, context):
    size = len(str(input_data.get("tool_response", "")))
    write_event("tool_result", **base(input_data, tool_use_id),
                outcome="returned", result_chars=size)
    return {}


async def audit_failure(input_data, tool_use_id, context):
    size = len(str(input_data.get("error", "")))
    write_event("tool_error", **base(input_data, tool_use_id),
                outcome="fail", error_chars=size)
    return {}


options = ClaudeAgentOptions(hooks={
    "PreToolUse": [HookMatcher(hooks=[audit_request], on_failure="block")],
    "PostToolUse": [HookMatcher(hooks=[audit_result])],
    "PostToolUseFailure": [HookMatcher(hooks=[audit_failure])],
})
```

Not run by the content team — you will run and verify it in the lab.

Adapted from three docs samples on [sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks). Unchanged from the docs: the callback signature `(input_data, tool_use_id, context)`, reading `input_data["tool_input"]`, returning `{}`, registering a `HookMatcher` with no matcher under an event name, and `on_failure="block"`. Our additions: the three callback bodies, `base`, `RUN_ID`, `AGENT`, and registering under `PostToolUse` and `PostToolUseFailure`. The docs' own multi-hook sample registers a placeholder named `audit_logger` under `PreToolUse`; this file fills that placeholder in.

**What each important part does**

- `RUN_ID` is one ID per run of your program. `session_id` comes from the hook input, which every hook event shares. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- `base(...)` builds the fields every record has. It holds the "who" (`actor`), part of the "what" (`tool_name`) and the joining ID (`tool_use_id`).
- `audit_request` writes `tool_requested`. It passes the tool input through `summarize` first. The raw `tool_input` never reaches the file.
- `return {}` means no decision. Normal permissions apply, and the call can still reach your 10.6 gate. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- `audit_result` logs only the *size* of the result, as `result_chars`. Tool results can hold file contents and customer data. Content team advice: cap what you log from results, and never log them whole.
- `input_data.get("tool_response", "")` uses `.get` on purpose. The `tool_response` field is confirmed on the Claude Code hooks page. ([hooks](https://code.claude.com/docs/en/hooks)) The brief did not confirm that the Python SDK callback receives it. If it is missing, the size is 0 and the record is still written.
- `outcome="returned"` does not say "success". The hooks reference says that for a failed call, `tool_response` is the error text as a string. ([hooks](https://code.claude.com/docs/en/hooks)) So this hook alone cannot promise the call succeeded. Check in the lab which hook fires for which kind of failure.
- `audit_failure` handles `PostToolUseFailure`. Its input has `tool_name`, `tool_input`, `tool_use_id` and `error`. ([hooks](https://code.claude.com/docs/en/hooks)) We log the size of the error, not its text, because error text can contain secrets (1.6).
- `HookMatcher(hooks=[...])` has no `matcher`. Without a matcher, a hook runs for every event of that type. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks)) An audit hook must see every tool, so leave the matcher out.
- `on_failure="block"` on the `PreToolUse` matcher makes the audit fail closed. If `write_event` raises, the tool call is blocked instead of going ahead. Needs SDK v0.2.177 or later. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- The two "post" matchers do not set `on_failure="block"`. For `PostToolUse` the tool has already run, so blocking cannot undo it; Claude would only receive the failure as feedback. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

### Part 3 — recording the approval decision (learning prototype)

This replaces the `can_use_tool` function from 10.6, Part 1. Keep the rest of the 10.6 script (the approvers, the dummy hook, `prompt_stream`, `main`). Add your audit hooks next to the dummy hook in the `PreToolUse` list.

```python
import asyncio
import os

from claude_agent_sdk.types import PermissionResultAllow, PermissionResultDeny

from audit import pseudonym, write_event
from audit_hooks import AGENT, RUN_ID

APPROVER_ID = pseudonym(os.environ.get("APPROVER_ID", "unknown"))
DENY_TEXT = {
    "approval_refused": "The approver refused this action. Do not retry it.",
    "approval_timeout": "No reply from the approver in time. Do not retry it.",
}


async def can_use_tool(tool_name, input_data, context):
    if tool_name in READ_ONLY:
        return PermissionResultAllow(updated_input=input_data)
    shown = input_data.get("command") if tool_name == "Bash" else input_data
    try:
        approved = await asyncio.wait_for(
            APPROVER(tool_name, shown), timeout=APPROVAL_TIMEOUT_SECONDS)
        event = "approval_granted" if approved else "approval_refused"
        who = APPROVER_ID
    except asyncio.TimeoutError:
        event, who = "approval_timeout", "none"
    try:
        write_event(event, run_id=RUN_ID, actor=AGENT, approver=who,
                    tool_name=tool_name,
                    tool_use_id=getattr(context, "tool_use_id", None))
    except OSError:
        return PermissionResultDeny(
            message="Audit log unavailable. The action was NOT run. Stop and report.")
    if event == "approval_granted":
        return PermissionResultAllow(updated_input=input_data)
    return PermissionResultDeny(message=DENY_TEXT[event])
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the 10.6 lesson's gate, which is itself adapted from the docs' approval sample. Unchanged from 10.6: `READ_ONLY`, `APPROVER`, `APPROVAL_TIMEOUT_SECONDS`, `shown`, the timeout and the two return types. Our changes: the three `print("DECISION ...")` lines are replaced by one `write_event` call, an `APPROVER_ID` is added, and the write is wrapped so a failed write denies the action. The `can_use_tool` names (`context.tool_use_id`, `PermissionResultAllow`, `PermissionResultDeny`, the `.types` import) match the 10.6 lesson, which sources them to the Python SDK reference and the user-input page. ([python-sdk](https://code.claude.com/docs/en/agent-sdk/python), [user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**What each important part does**

- `APPROVER_ID` is the "who approved". It is read from an environment variable here and pseudonymized before it is written. In a real system the identity must come from wherever the person signed in. OWASP asks for the "User identity (if authenticated or otherwise known)". ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))
- Three different event names record three different outcomes. A refusal and a timeout are not the same fact, and an auditor will ask which it was.
- On timeout, `who` is `"none"`. Nobody decided. Writing the approver's ID there would say a person refused when no person did.
- The decision is written **before** the function returns allow. If you returned first and wrote after, a crash in between would leave an approved action with no record.
- `except OSError` catches a failed file write and returns a deny. This is fail closed, written by hand, because `on_failure="block"` is a `HookMatcher` option and this function is not a hook. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- `getattr(context, "tool_use_id", None)` reads the joining ID from the permission context. The Python SDK reference says the context's `tool_use_id` is the "Identifier of the specific tool call this prompt is for. Always populated when delivered to `can_use_tool`" (typed `str | None`). ([python-sdk](https://code.claude.com/docs/en/agent-sdk/python)) The code still tolerates a missing value. In the lab, confirm that it equals the one in the `tool_requested` record.
- The record holds the tool name and the decision, not `shown`. The exact command is already summarized in the `tool_requested` record with the same `tool_use_id`.
- `PermissionResultAllow(updated_input=input_data)` approves exactly what was shown (10.6).
- The import of `PermissionResultAllow` and `PermissionResultDeny` is the same as in 10.6: from `claude_agent_sdk.types`. Check it against the SDK reference. ([python-sdk](https://code.claude.com/docs/en/agent-sdk/python)) The reference does not say whether these types are also exported at the top level, so use the `.types` path.
- Reminder from 10.6: the `can_use_tool` sample needs the `dummy_hook` workaround and streaming input to keep the stream open. Your audit hooks sit beside it in the `PreToolUse` list. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

### Part 4 — checking the chain (learning prototype)

Save as `verify_audit.py`.

```python
import hashlib
import json


def verify(path="audit.jsonl"):
    prev = "0" * 64
    with open(path, encoding="utf-8") as f:
        for number, raw in enumerate(f, start=1):
            line = raw.rstrip("\n")
            if json.loads(line)["prev"] != prev:
                return f"chain broken at line {number}"
            prev = hashlib.sha256(line.encode()).hexdigest()
    return "ok"


print(verify())
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team from the brief's team advice. OWASP asks for tamper detection but does not prescribe this method. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))

**What each important part does**

- `prev` starts at the same 64 zeros the writer starts with.
- For each line, the verifier compares the stored `prev` with the hash it computed from the line before. A mismatch means a line was changed, removed or inserted before this point.
- It recomputes the hash from the exact text of the line, as the writer did.

**What the code's logic says should happen.** Run the agent once, then run the verifier: it prints `ok`. Edit one character in a middle line and run it again: it reports the line after the edit. Confirm both yourself.

**What this whole prototype does not do**

- It does not detect removal of the *last* lines. Nothing after them holds their hash.
- It does not stop someone who can rewrite the whole file. They can recompute every hash. The chain shows accidental or careless changes. Real protection needs the copy on read-only media and restricted access that OWASP asks for. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)) (The two limits are content team reasoning.)
- It records no "where" fields: no application version, no host. Add them in the lab. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))
- It has no test yet. The lab asks you to plant a fake secret and a fake email in a tool input, run the writer, and assert that neither string appears in the file. (Content team advice.)
- It has no retention: nothing ever deletes old records.

---

## 6. Real-world use

A production audit log keeps the same events and fields. The differences are in what surrounds the file.

**Storage and access**

- The log is copied off the machine that wrote it, to storage the agent cannot change. OWASP: "Store or copy log data to read-only media as soon as possible". ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))
- Read access is limited to a small group and reviewed on a schedule. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))
- When logs travel over an untrusted network, they use a secure transmission protocol. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))
- The agent's own tools must not be able to write to the audit file. This follows from 10.3 and 10.5. (Content team advice.)

**Retention**

A retention period is set with the legal and compliance teams, and enforced in both directions: not destroyed early, not kept past the end. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)) This is one of the conversations R10 describes. Topic 15.3 covers it.

**Identity**

The approver's identity comes from an authenticated channel, not from a variable someone can set. The mapping from stand-in to real person is kept elsewhere, with tighter access than the log. (Content team advice.)

**Levels and configuration**

OpenSSF says to set log levels in service or deployment configuration, not in application code, and to use DEBUG level only outside live deployments. ([openssf](https://best.openssf.org/Secure-Coding-Guide-for-Python/06_logging/pyscg-0019/)) A debug log is where raw tool inputs tend to leak.

**A second layer for your ordinary logs**

Your agent also writes ordinary application logs through Python's `logging` module. Those need protection too. A `logging.Filter` can change a record before it is written: its `filter(record)` method "Returns false for no, true for yes", and filters "can either modify log records in-place or return a completely different record instance". A filter that changes the record in place changes the one record object that every handler receives, so handlers that run after it also see the change. (This is team inference from the 3.12 note on the page; the page does not state it directly.) To isolate one output, the filter must return a new record, which needs Python 3.12 or later. ([python-logging](https://docs.python.org/3/library/logging.html))

```python
import logging
import re
import time

EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")


class RedactFilter(logging.Filter):
    def filter(self, record):
        record.msg = EMAIL.sub("[EMAIL]", record.getMessage())
        record.args = None
        return True


handler = logging.StreamHandler()
handler.addFilter(RedactFilter())
logging.Formatter.converter = time.gmtime
logging.getLogger().addHandler(handler)
```

Not run by the content team — you will run and verify it in the lab.

Label: **learning prototype**. Written by the content team. The pattern, a `logging.Filter` subclass that changes each record in its `filter(self, record)` method, is from the logging cookbook, whose own demo adds `ip` and `user` attributes. ([cookbook](https://docs.python.org/3/howto/logging-cookbook.html)) The email pattern, `getMessage()` and `StreamHandler` are not documented in the brief.

- `filter` rewrites the message with emails replaced, then returns `True` so the record is still logged. It modifies the record in place. Returning a new record instead needs Python 3.12 or later. ([python-logging](https://docs.python.org/3/library/logging.html))
- `handler.addFilter(...)` puts the filter on one handler. Because this filter edits the record in place, other handlers that run later see the redacted text too. To redact only one output, return a new record (Python 3.12 or later). ([python-logging](https://docs.python.org/3/library/logging.html))
- `logging.Formatter.converter = time.gmtime` renders `asctime` in GMT. The default is local time. ([python-logging](https://docs.python.org/3/library/logging.html))
- One email pattern is a net with holes. It is a second layer. The first layer is still not putting personal data into log calls at all. ([openssf](https://best.openssf.org/Secure-Coding-Guide-for-Python/06_logging/pyscg-0019/))

A related trap: `logger.info(..., extra={...})` copies the dict into the record. The keys "should not clash with the keys used by the logging system". If a format string names an extra key that a call did not supply, formatting raises an exception and the message is not logged. ([python-logging](https://docs.python.org/3/library/logging.html)) For an audit record, a line that silently goes missing is the worst outcome. That is one reason this lesson writes the audit file directly with a fixed set of fields.

**Using the SDK's own telemetry beside it**

In 9.5 you saw that the SDK can export events such as `tool_decision` and `tool_result`, tagged per user, and that these form a per-user audit trail. Many teams keep both: telemetry for operations, and their own audit file for the fixed schema, the redaction and the tamper check. (The combination is content team judgement.)

**MCP tools**

MCP tools appear in hooks under names of the form `mcp__<server>__<action>`. The docs' example pattern for matching them is `^mcp__`. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks)) An audit hook with no matcher sees them as well. Check in the lab that your 5.3 server's tools appear in the file.

**Shell-command hooks**

In Claude Code itself (not the SDK), the same audit can be a shell command hook set in a settings file. It receives JSON on standard input with `session_id`, `transcript_path`, `cwd`, `hook_event_name`, and for tool events `tool_name`, `tool_input` and `tool_use_id`. Exit code 0 is success. Exit code 2 blocks, on events that support blocking. ([hooks](https://code.claude.com/docs/en/hooks))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Hooks fail open by default.** A crashing audit hook lets the action go ahead unless you set `on_failure="block"`. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))
- **A matcher covers only the tools it names.** A `Write|Edit` matcher does not fire for a `Bash` command that writes the same file. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks)) An audit hook with a narrow matcher has holes.
- **No fixed order between hooks.** Matching hooks run in parallel and complete in no fixed order. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks)) The audit hook cannot record what another hook decided.
- **A hashed argument is not readable.** The auditor sees that a command existed, not its text. That is the price of keeping secrets out. Widening the allow-list makes the log more useful and more dangerous. (Content team judgement.)
- **A hash chain in one file is weak evidence.** See the end of section 5.
- **The log only covers what goes through hooks and the gate.** Anything your own code does outside a tool call is not recorded unless you write an event for it. (Content team reasoning.)
- **Hook fields move.** Several events are TypeScript-only, and options are tied to versions. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Async logging hook: return `{"async_": True, "asyncTimeout": 30000}` | The agent continues without waiting for the log write. The docs say to use async hooks "only for side effects like logging, metrics, or notifications". ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks)) | Async output cannot block or modify. So it cannot fail closed. Fine for low-risk tools, wrong for risky ones. | Emerging |
| `PermissionRequest` hook | Fires when a tool call needs a permission decision. Its output is a `decision` with `behavior` `"allow"` or `"deny"`. ([hooks](https://code.claude.com/docs/en/hooks)) | Its input has `tool_name` and `tool_input` "without `tool_use_id`", so the record is harder to join to the others. | Emerging |
| Shell command hook in settings | Works in Claude Code with no Python program. ([hooks](https://code.claude.com/docs/en/hooks)) | A separate process per event; logic lives in a script. | Emerging |
| SDK telemetry events (9.5) | A per-user trail with no hook code. | You do not control the schema; export failures are silent (9.5). | See 9.5 |
| Python `logging` with filters | Standard handlers and levels. ([python-logging](https://docs.python.org/3/library/logging.html)) | A formatting error can drop a message. ([python-logging](https://docs.python.org/3/library/logging.html)) | Established |

**The main trade-off: complete or fast**

A blocking audit hook that fails closed gives a complete record and adds a file write before every tool call. An async hook is faster and can lose records. Content team advice: fail closed for risky actions. For read-only tools you may accept the async route.

**When not to use it, or not this way**

- Do not log a field at all when the law or your policy does not allow it. OWASP: "Never log data unless it is legally sanctioned." ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))
- Do not use the audit log for debugging. It is deliberately poor in detail. Use traces (9.5).
- Do not use debug logs as an audit log. They have no fixed schema, short retention and wide access. (Content team advice.)
- Do not keep the audit log forever "to be safe". Keeping it past the retention period is also a fault. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))
- Do not rely on this single-file prototype as legal evidence. It is a learning build.

---

## 8. Common mistakes

**1. Logging the raw tool input**

- *How to spot it:* search the audit file for a planted fake secret or a fake email after a test run. If either appears, raw input is reaching the file.
- *How to fix it:* pass every `tool_input` through the summarizer before writing. Log names, sizes and hashes; allow-list the few readable fields. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html), [openssf](https://best.openssf.org/Secure-Coding-Guide-for-Python/06_logging/pyscg-0019/))

**2. Redacting by deny-list only**

- *How to spot it:* a secret under an unexpected argument name, such as `auth` or `pwd`, appears in the file.
- *How to fix it:* hide every value by default and allow-list what may be readable. Keep the key scrubber as a second layer. (Content team advice.)

**3. Logging the whole tool result**

- *How to spot it:* the audit file grows by kilobytes per call and contains file contents.
- *How to fix it:* log the size of the result, or a capped summary. Never log full results, prompts or retrieved documents. (Content team advice.)

**4. An audit hook that fails open**

- *How to spot it:* make the audit path unwritable and run a risky task. The tool runs anyway, and your application receives a warning tagged `hook_callback_failed`.
- *How to fix it:* set `on_failure="block"` on the `PreToolUse` matcher (SDK v0.2.177 or later). ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**5. Making the pre-call audit hook async**

- *How to spot it:* the hook returns `{"async_": True, ...}` and risky calls still run when the log cannot be written.
- *How to fix it:* async output cannot block. Use a normal hook for risky tools. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**6. A narrow matcher on the audit hook**

- *How to spot it:* a file changed, and the audit file has no record of it. The change went through `Bash`, and the matcher was `Write|Edit`.
- *How to fix it:* register the audit hook with no matcher, so it runs for every tool event. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**7. Recording only approvals**

- *How to spot it:* the file has `approval_granted` records and nothing for refusals or timeouts.
- *How to fix it:* write a record for every outcome of the gate, with a distinct event name for each. (Content team advice.)

**8. Recording the approver on a timeout**

- *How to spot it:* an `approval_timeout` record names a person.
- *How to fix it:* set `approver` to `"none"`. Nobody decided. (Content team advice.)

**9. Records that cannot be joined**

- *How to spot it:* you can see an approval and a tool call but cannot prove they belong together.
- *How to fix it:* put `tool_use_id` in every record. It correlates the pre and post events for the same call. ([sdk-hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**10. Writing the audit record from the model's summary**

- *How to spot it:* the record text reads like prose ("I removed the old file"), or it disagrees with what actually ran.
- *How to fix it:* build records only from hook inputs: `tool_name`, `tool_input`, the result. (Content team advice.)

**11. Free-text audit lines**

- *How to spot it:* lines such as `approved Bash by sam at 9:14`. A tool input that contains a line break can forge a second line.
- *How to fix it:* use a structured format such as JSON, one object per line, and sanitize event data. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))

**12. Local-time timestamps**

- *How to spot it:* records from two machines appear out of order, or the times shift by hours.
- *How to fix it:* store UTC (content team advice) and keep clocks synchronized. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)) In `logging`, set `Formatter.converter = time.gmtime`. ([python-logging](https://docs.python.org/3/library/logging.html))

**13. Real names and emails as the approver**

- *How to spot it:* the `approver` field holds an email address.
- *How to fix it:* write a stable stand-in and keep the mapping elsewhere with tighter access. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))

**14. Audit and debug output in one file**

- *How to spot it:* stack traces and audit records are interleaved; the whole team can read the file.
- *How to fix it:* a separate file or store, a fixed schema, restricted read access. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html))

**15. No tamper check, or a chain that breaks on restart**

- *How to spot it:* you edit a line and nothing notices. Or the verifier fails at the first line of every new run.
- *How to fix it:* add tamper detection. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)) For the hash chain, load the last line's hash at start-up instead of starting from zeros. (Content team advice.)

**16. A missing `extra` key silently drops a log message**

- *How to spot it:* some messages never appear, and the format string names a key that not every call supplies.
- *How to fix it:* supply every key the format string names, on every call, or add them with a filter. ([python-logging](https://docs.python.org/3/library/logging.html), [cookbook](https://docs.python.org/3/howto/logging-cookbook.html))

**17. Debug level left on in a live deployment**

- *How to spot it:* raw payloads appear in production logs.
- *How to fix it:* set levels in deployment configuration, and keep DEBUG out of live deployments. ([openssf](https://best.openssf.org/Secure-Coding-Guide-for-Python/06_logging/pyscg-0019/))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. An auditor asks: "On Tuesday the agent ran a delete command. Who approved it, and did it actually run?" Name each record you would look for, the event that wrote it, the field that joins them, and how the file would look different if the approver had refused, or had never replied.
2. A tool input contains an API token under the key `auth`, and a customer's email inside a `note` field. Walk through what the Part 1 summarizer does to each one. Then explain why an allow-list is safer than a deny-list, what the auditor loses because of it, and how you would test that neither value reached the file.
3. The disk is full and the audit write raises an error. What does the SDK do by default, and why is that dangerous here? Name the setting that changes it, explain why an async hook cannot give the same protection, and say what the hash chain can and cannot prove about the file afterwards.

---

## 10. Sources

All taken from this topic's `resources.md`.

- OWASP Logging Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html (the brief received excerpts; the "Which events to log" and "Data to exclude" lists may hold more items)
- Agent SDK: Intercept and control agent behavior with hooks — https://code.claude.com/docs/en/agent-sdk/hooks
- OpenSSF Python Secure Coding Guide, pyscg-0019 Exclude Sensitive Data From Logs — https://best.openssf.org/Secure-Coding-Guide-for-Python/06_logging/pyscg-0019/
- Claude Code hooks reference — https://code.claude.com/docs/en/hooks (a long page; the brief read the first 200,000 of 301,722 characters)
- Python `logging` module reference — https://docs.python.org/3/library/logging.html
- Python Logging Cookbook — https://docs.python.org/3/howto/logging-cookbook.html (the section on structured JSON logging was not read)
- Agent SDK quickstart — https://code.claude.com/docs/en/agent-sdk/quickstart
- Agent SDK Python reference (`ToolPermissionContext`, `PermissionResult*`) — https://code.claude.com/docs/en/agent-sdk/python
- Agent SDK user input and approvals (Allow/Deny types, `dummy_hook`) — https://code.claude.com/docs/en/agent-sdk/user-input
- `claude-agent-sdk` on PyPI (version only) — https://pypi.org/project/claude-agent-sdk/

**Content team advice, not from the docs.** These points are marked where they appear: JSON Lines in an append-only file; the event names and record fields; logging the approval decision as its own event, including refusal and timeout; allow-list redaction with a key scrubber and a value scan; pseudonymized approvers; capped result sizes; the hash chain and verifier; failing closed when the log cannot be written; keeping the audit log apart from debug logs; UTC timestamps; recording real tool input rather than the model's summary.

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson has been run.
- Parts 1 and 4 and the `RedactFilter` sample are written by the content team. The brief has no reference code for them. The exact behaviour of the standard-library calls they use (`hashlib.sha256`, `json.dumps` with `sort_keys`, `time.strftime`, file append mode, `uuid.uuid4`, `re`, `LogRecord.getMessage`, `logging.StreamHandler`) is assumed from basic Python and is not documented in the brief.
- That `json.dumps` keeps each record on one line when a value contains a line break. The log-injection defence in this lesson depends on it. Test it with a planted line break.
- Whether `tool_response` is available to the Python SDK `PostToolUse` callback. It was confirmed only on the Claude Code hooks page.
- Whether a failed tool call fires `PostToolUse`, `PostToolUseFailure`, or both, in the Python SDK.
- Whether any "post" event is written for a call that was denied.
- That the `can_use_tool` `tool_use_id` equals the hook's `tool_use_id`. The Python SDK reference confirms the context carries `tool_use_id`; lab Step 9 confirms the two values match.
- What the SDK does if `can_use_tool` itself raises an error. Part 3 avoids the question by catching `OSError`.
- Whether `on_failure="block"` blocks the call when the hook raises `OSError` from a failed file write, as the docs' wording suggests.
- The part of the hooks reference beyond character 200,000 was not read.
- A legal or regulatory retention period was not looked for. That belongs to topic 15.3.
- Current model IDs were not checked. The samples set none.
