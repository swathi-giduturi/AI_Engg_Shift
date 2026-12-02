# Resource brief: 10.7 Audit logging

Outcome: add an audit log that answers "who approved what, when, and what did the agent do", and keeps secrets and personal data out of it. Prerequisites: 10.6 (human approval), 9.5 (observability and tracing). JD: R5, R10, P6. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed summary, not raw text. Long pages were cut off where stated. The OWASP quotes are excerpts of 125 characters or fewer as returned by the tool. The hooks page (https://code.claude.com/docs/en/hooks) is 301,722 characters; characters 0 to 200,000 were read, the last 101,722 were not.

## 1. Key facts

1. The OWASP Logging Cheat Sheet says application logs must record "when, where, who and what" for each event. https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
2. WHEN: "Log date and time (international format)", plus an interaction identifier that links related events from one user action. The page separates event time from logging time ("the event timestamp may be different to the time of logging") and says "Synchronize time across all servers and devices." The page does not mention UTC. https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
3. WHERE: application identifier (for example name and version), host address, service, and the page or entry point. https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
4. WHO: source address and "User identity (if authenticated or otherwise known)", for example a database primary key or username. https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
5. WHAT: event type, severity, description. An optional "Result status" says whether the action succeeded, for example "Success, Fail, Defer". https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
6. OWASP "Which events to log" starts "Where possible, always log:" and includes "Authentication successes and failures", "Authorization (access control) failures" and "Deserialization failures". (The list was excerpted by the tool and may hold more items.) https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
7. OWASP "Data to exclude": "Never log data unless it is legally sanctioned." Listed items include "Authentication passwords", "Encryption keys and other primary secrets", and "Session identification values (consider replacing with a hashed value if needed to track session specific events)". (Excerpted; more items may exist.) https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
8. On PII, OWASP says sensitive personal data and some forms of PII should usually not be recorded directly, and should be removed, masked, sanitized, hashed or encrypted. The full sentence, re-opened 2026-11-26 (tool returned it in two excerpts): "Consider using personal data de-identification techniques such as deletion, scrambling or pseudonymization" + "of direct and indirect identifiers where the individual's identity is not required, or the risk is considered too great." Context: it follows the bullet "Non sensitive personal data (e.g. personal names, telephone numbers, email addresses)". The next sentence: "In some systems, sanitization can be undertaken post log collection, and prior to log display." https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
9. Protecting logs at rest: "Build in tamper detection so you know if a record has been modified or deleted"; "Store or copy log data to read-only media as soon as possible"; "The privileges to read log data should be restricted and reviewed periodically". In transit over untrusted networks, "use a secure transmission protocol". https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
10. Log injection: "Do not use unstructured text log formats." "Instead, use structured log formats, such as JSON." "Perform sanitization on all event data to prevent log injection attacks". https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
11. Retention: logs "must not be destroyed before the duration of the required data retention period" and "must not be kept beyond this time." https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
12. OpenSSF rule "pyscg-0019: Exclude Sensitive Data From Logs": do not log passwords or credit card numbers; encrypt or anonymize personal information such as usernames and birth dates before it reaches logs; set log levels in service or deployment configuration, not in application code. Its non-compliant example logs "User %s login attempt: password=%s, security answer=%s"; the compliant one logs "User %s login attempt". DEBUG level should only be used outside live deployments. https://best.openssf.org/Secure-Coding-Guide-for-Python/06_logging/pyscg-0019/
13. Agent SDK hooks are callbacks that run on agent events. The docs list "Log and audit tool calls for compliance, debugging, or analytics" and "Require human approval for sensitive actions" as uses. https://code.claude.com/docs/en/agent-sdk/hooks
14. SDK hook events for Python (Yes in the Python column): `PreToolUse` (tool call request, can block or modify), `PostToolUse` (tool result; the docs' example use is "Log file changes to an audit trail"), `PostToolUseFailure` (tool failure), `UserPromptSubmit`, `Stop`, `SubagentStart`, `SubagentStop`, `PreCompact`, `PermissionRequest` (a tool call needs a permission decision), `Notification`. `SessionStart`, `SessionEnd`, `PermissionDenied`, `StopFailure` and `PostCompact` are TypeScript-only in the SDK table. https://code.claude.com/docs/en/agent-sdk/hooks
15. A hook callback takes three arguments: `input_data`, `tool_use_id`, `context`. All inputs share `session_id`, `cwd` and `hook_event_name`. Tool events add `tool_name` and `tool_input`. `tool_use_id` "correlates `PreToolUse` and `PostToolUse` events for the same tool call". In Python, `context` is "reserved for future use". https://code.claude.com/docs/en/agent-sdk/hooks
16. `PreToolUse` output goes in `hookSpecificOutput` with `permissionDecision` (`"allow"`, `"deny"`, `"ask"`, `"defer"`), `permissionDecisionReason` and `updatedInput`. Return `{}` for no decision. When several hooks disagree, `deny` beats `defer`, which beats `ask`, which beats `allow`. https://code.claude.com/docs/en/agent-sdk/hooks
17. Matching hooks run in parallel and in non-deterministic completion order, so write each hook to act independently. The docs' multi-hook example registers `authorization_check`, `input_validator` and `audit_logger` under `PreToolUse`. https://code.claude.com/docs/en/agent-sdk/hooks
18. Async hooks: return `{"async_": True, "asyncTimeout": 30000}` (Python) to continue without waiting. The docs say async output cannot block or modify, and "Use them only for side effects like logging, metrics, or notifications." https://code.claude.com/docs/en/agent-sdk/hooks
19. Failing hooks fail open by default: "if a callback throws or returns output that fails validation, the action goes ahead" and the app gets a warning whose `tag` is `hook_callback_failed`. Set `on_failure="block"` (Python) on the `HookMatcher` to block instead. Needs Python Agent SDK v0.2.177 or later. For `PostToolUse` the tool has already run, so Claude receives the failure as feedback. https://code.claude.com/docs/en/agent-sdk/hooks
20. Matcher limits: a `Write|Edit` matcher does not fire for a Bash command that writes the same file. Without a matcher, a hook runs for every event of that type. MCP tools match as `mcp__<server>__<action>`; the docs' example regex is `^mcp__`. https://code.claude.com/docs/en/agent-sdk/hooks
21. `PostToolUse` (shell-hook page) input has `tool_input`, `tool_response`, `tool_use_id` and optional `duration_ms`. "For a failed call, `tool_response` is the error text as a string." `PostToolUseFailure` input has `tool_name`, `tool_input`, `tool_use_id`, `error`, and optional `is_interrupt` and `duration_ms`. https://code.claude.com/docs/en/hooks
22. `PermissionRequest` hook input has `tool_name` and `tool_input` ("without `tool_use_id`"); output is a `decision` object with `behavior` (`"allow"` or `"deny"`), and for deny `message` and `interrupt`. "Claude Code doesn't read exit code 2 as a decision on this event." Useful as the point where a person's approve or refuse choice can be recorded. https://code.claude.com/docs/en/hooks
23. Shell command hooks (settings file) receive JSON on stdin with `session_id`, `transcript_path`, `cwd`, `hook_event_name`, and for tool events `tool_name`, `tool_input`, `tool_use_id`. Exit code 0 is success; exit code 2 blocks on events that support blocking. Config key path: `hooks` > event name > `matcher` > `hooks` list with `"type": "command"`, `"command"`. https://code.claude.com/docs/en/hooks
24. Python `logging.Filter.filter(record)`: "Returns false for no, true for yes. Filters can either modify log records in-place or return a completely different record instance which will replace the original log record." Returning a new record needs Python 3.12 or later. The 3.12 "Changed in version" note says this "allows filters attached to a `Handler` to modify the log record before it is emitted, without having side effects on other handlers." So an in-place filter changes the record that later handlers also see (team inference from that note; the page does not state it directly). To isolate one output, return a new record (3.12 or later). https://docs.python.org/3/library/logging.html
25. `Logger.debug/info(..., extra={...})` copies the dict into the `LogRecord.__dict__`. Keys "should not clash with the keys used by the logging system". A format string that names a missing extra key causes a formatting exception, so the message is not logged. https://docs.python.org/3/library/logging.html
26. `LogRecord.created` is the creation time as epoch seconds. `asctime` defaults to local time like '2003-07-08 16:49:45,896'; set `Formatter.converter = time.gmtime` to render in GMT. https://docs.python.org/3/library/logging.html
27. The logging cookbook shows a user-defined `logging.Filter` subclass that adds attributes (`ip`, `user`) to each record in its `filter(self, record)` method, then prints them with the format string. Its demo values are random, not real context. https://docs.python.org/3/howto/logging-cookbook.html
28. From the 10.6 sources, re-opened 2026-11-26: the `can_use_tool` callback's `context` is a `ToolPermissionContext` with fields `signal`, `suggestions`, `tool_use_id`, `agent_id`, `blocked_path`, `decision_reason`, `title`, `display_name`, `description`. The page says `tool_use_id` is the "Identifier of the specific tool call this prompt is for. Always populated when delivered to `can_use_tool`" (typed `str | None`). So the approval record can be joined to the hook records by `tool_use_id`. https://code.claude.com/docs/en/agent-sdk/python
29. From the 10.6 sources, re-opened 2026-11-26: `PermissionResultAllow(behavior="allow", updated_input=None, updated_permissions=None)` and `PermissionResultDeny(behavior="deny", message="", interrupt=False)` are imported with `from claude_agent_sdk.types import HookMatcher, PermissionResultAllow, PermissionResultDeny, ToolPermissionContext`. The user-input page's Python sample needs a "Required workaround": a `dummy_hook(input_data, tool_use_id, context)` returning `{"continue_": True}` registered as `hooks={"PreToolUse": [HookMatcher(matcher=None, hooks=[dummy_hook])]}`, with streaming input, "keeps the stream open for can_use_tool". The Python reference page does not say whether these types are also exported at the top level. https://code.claude.com/docs/en/agent-sdk/user-input and https://code.claude.com/docs/en/agent-sdk/python

## 2. Setup facts

- Python 3.10 or later for the Agent SDK. https://code.claude.com/docs/en/agent-sdk/quickstart
- Install: `pip install claude-agent-sdk` (inside a venv) or `uv add claude-agent-sdk`. Package name `claude-agent-sdk`; import as `claude_agent_sdk`. https://code.claude.com/docs/en/agent-sdk/quickstart
- Environment variable `ANTHROPIC_API_KEY`, read from the process environment. The SDK does not load `.env` files automatically. https://code.claude.com/docs/en/agent-sdk/quickstart
- Account: an Anthropic account and API key from the Claude Console; model calls cost money. https://code.claude.com/docs/en/agent-sdk/quickstart
- The SDK bundles a native Claude Code binary for most installs. https://code.claude.com/docs/en/agent-sdk/quickstart
- Team choice, no source: build the audit log with only standard-library modules (`logging`, `json`, `hashlib`, `time`). The `logging` and `time` behaviour in facts 24 to 26 is sourced to the Python logging page; `json` and `hashlib` docs pages were not opened in this run.
- No model ID is needed to build the log. The lesson can reuse whichever agent the learner built in 6.x and 10.6. Model IDs were not checked in this run.

## 3. Reference code

### A. Register a hook callback on `PreToolUse` (the place to attach an audit logger)

Source: https://code.claude.com/docs/en/agent-sdk/hooks (the "How hooks work" example).

```python
import asyncio
from claude_agent_sdk import (
    AssistantMessage,
    ClaudeSDKClient,
    ClaudeAgentOptions,
    HookMatcher,
    ResultMessage,
)


# Define a hook callback that receives tool call details
async def protect_env_files(input_data, tool_use_id, context):
    # Extract the file path from the tool's input arguments
    file_path = input_data["tool_input"].get("file_path", "")
    file_name = file_path.split("/")[-1]

    # Block the operation if targeting a .env file
    if file_name.lower() == ".env":
        return {
            "hookSpecificOutput": {
                "hookEventName": input_data["hook_event_name"],
                "permissionDecision": "deny",
                "permissionDecisionReason": "Cannot modify .env files",
            }
        }

    # Empty object: no decision, normal permissions apply
    return {}


async def main():
    options = ClaudeAgentOptions(
        hooks={
            # Register the hook for PreToolUse events
            # The matcher filters to only Write and Edit tool calls
            "PreToolUse": [HookMatcher(matcher="Write|Edit", hooks=[protect_env_files])]
        }
    )

    async with ClaudeSDKClient(options=options) as client:
        await client.query("Create a .env file with the standard local development database configuration")
        async for message in client.receive_response():
            # Filter for assistant and result messages
            if isinstance(message, (AssistantMessage, ResultMessage)):
                print(message)


asyncio.run(main())
```

Unchanged.

### B. Several hooks on one event, including a named audit logger

Source: https://code.claude.com/docs/en/agent-sdk/hooks ("Register multiple hooks"). The callbacks are placeholders the learner writes.

```python
options = ClaudeAgentOptions(
    hooks={
        "PreToolUse": [
            HookMatcher(hooks=[authorization_check]),
            HookMatcher(hooks=[input_validator]),
            HookMatcher(hooks=[audit_logger]),
        ]
    }
)
```

Unchanged.

### C. Fail closed when a hook callback fails

Source: https://code.claude.com/docs/en/agent-sdk/hooks ("Block the action when a callback fails").

```python
options = ClaudeAgentOptions(
    hooks={
        "PreToolUse": [
            HookMatcher(matcher="Bash", hooks=[check_policy], on_failure="block")
        ]
    }
)
```

Unchanged (`check_policy` is a placeholder the learner defines).

## 4. Versions

Checked 2026-11-25.
- `claude-agent-sdk` on PyPI: 0.2.189, released November 25, 2026, Python 3.10 or later. https://pypi.org/project/claude-agent-sdk/
- `on_failure="block"` needs Python Agent SDK v0.2.177 or later. https://code.claude.com/docs/en/agent-sdk/hooks
- Python 3.12 or later is needed to return a replacement `LogRecord` from a filter. https://docs.python.org/3/library/logging.html
- Claude Code hooks page and Agent SDK hooks page were current as fetched; they carry no version number of their own.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| OWASP Logging Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html | When, where, who, what fields; data to exclude; tamper protection; log injection; retention | 9.5 | 30 min | Essential |
| Agent SDK: Intercept and control agent behavior with hooks | https://code.claude.com/docs/en/agent-sdk/hooks | Hook events, callback signature, outputs, async logging hooks, fail-closed option | 10.6, 4.4 | 30 min | Essential |
| OpenSSF Python Secure Coding Guide: pyscg-0019 Exclude Sensitive Data From Logs | https://best.openssf.org/Secure-Coding-Guide-for-Python/06_logging/pyscg-0019/ | Short rule with compliant and non-compliant Python examples | 1.6 | 10 min | Essential |
| Claude Code hooks reference | https://code.claude.com/docs/en/hooks | Exact stdin fields, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest` input and output | 4.4 | 30 min (long page) | Optional |
| Python `logging` module reference | https://docs.python.org/3/library/logging.html | `Filter`, `LogRecord`, `extra`, `Formatter.converter` | 1.1 | 20 min | Essential |
| Agent SDK Python reference (`ToolPermissionContext`, `PermissionResult*`) | https://code.claude.com/docs/en/agent-sdk/python | `context.tool_use_id` in `can_use_tool`, Allow/Deny dataclasses, `.types` import | 10.6 | 15 min (section only) | Optional |

## 6. Maturity

Established for the logging principles (who/what/when, structured logs, keep secrets out, protect and retain logs): OWASP and OpenSSF publish them and they predate agents. Emerging for the agent-specific part: hook events and fields on the Agent SDK change often (the hooks page lists many TypeScript-only events and version-gated options), so check the page when building.

## 7. Team advice, not from the docs

- Write one JSON object per line (JSON Lines) to an append-only file. Easy to read, grep and load back in a test.
- Suggested record fields: `ts` (UTC ISO 8601), `run_id`, `session_id`, `tool_use_id`, `actor` (agent name), `approver` (person ID or "none"), `event` (such as `tool_requested`, `approval_granted`, `approval_refused`, `approval_timeout`, `tool_result`, `tool_error`), `tool_name`, `args_summary`, `outcome`. Use `tool_use_id` to join the request, the approval and the result.
- Log the approval decision as its own event from the 10.6 gate, not only the tool call. Record refusal and "no reply" (timeout) too, since those are what an auditor asks about.
- Redact by allow-list where possible: log argument keys and sizes, hashes of values, not the raw values. Add a key-based scrubber (keys like `password`, `token`, `api_key`, `authorization`) as a second layer, and also scan for known key patterns in values. Test it with a planted fake secret and a planted fake email, and assert neither appears in the file.
- Pseudonymize people (stable hash or internal ID) in the log, and keep the mapping elsewhere with tighter access.
- Cap the size of logged tool results; never log full model prompts or retrieved documents.
- Keep tamper evidence simple for a learning build: store a hash of the previous line in each record (a hash chain) and write a small verifier. The OWASP sheet asks for tamper detection but does not prescribe this method.
- Make the audit logger fail closed for risky actions: if the log cannot be written, do not run the tool. A hook that crashes fails open by default (fact 19).
- Do not mix the audit log with debug or trace logs. Audit logs have longer retention, tighter read access and a fixed schema.
- Prefer UTC for the stored timestamp.
- Keep the record of what the agent did separate from what the agent said it did: record the real tool input and the real result from the hook, not the model's summary.

## 8. Could not verify

- The Python logging cookbook section "Implementing structured logging" (JSON) was past the 100,000-character cut-off and not read, so no cookbook JSON example is cited.
- Hooks page characters beyond 200,000 were not read. The `PostToolUse` and `PermissionRequest` sections were read.
- The full text of the OWASP "Which events to log" and "Data to exclude" lists was returned only as excerpts.
- A regulatory or legal rule on audit retention periods was not looked for; that belongs to topic 15.3.
- Current model IDs were not checked.
- Lesson 10.6 now exists; names (`context.tool_use_id`, `PermissionResultAllow`, `PermissionResultDeny`, the `.types` import, `dummy_hook`) were matched against it and against the Python SDK reference and user-input pages (facts 28 and 29). Still verify live in the lab. Lesson 9.5 was not checked here; only its TOPICS.md row was read.
- `HookMatcher` is imported from the top level in reference code A (hooks page) and from `claude_agent_sdk.types` in the user-input page sample. Both appear in docs; the pages do not say whether one is an alias of the other.
- Whether `tool_response` is available to the Python SDK `PostToolUse` callback input was not confirmed on the SDK page; it was confirmed only on the Claude Code hooks page.
