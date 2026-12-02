Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 5.4 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

**Imports.** Both server files use `ResourceNotFoundError`, imported from `mcp.server.mcpserver.exceptions`. That import line was verified on the "Python SDK: URI templates" page; your installed SDK version may differ, so check that page if the import fails. `ToolError` and the run block come from 5.3 (`resources.md` section 2), not from the 5.4 SDK pages. The docs checked do not record the arguments of `ResourceNotFoundError`. We pass one message string, which is an assumption, so follow the page if it shows something else.

---

## Part A — Exercise: the on-call handbook server

### A.1 Reference `DECISIONS.md` (exercise Part A)

| # | Need | Block | Who decides | Reasoning |
|---|---|---|---|---|
| 1 | Service list and degraded count, attached to the chat | Direct resource | The application | Read-only data, and it is one fixed thing, so it has one fixed URI. |
| 2 | The text of one runbook, by service and name | Resource template | The application | Read-only data, but many of them. One template with two blanks stands for all of them. |
| 3 | Record an acknowledgement | Tool | The model | It changes data. That is a side effect, and an action belongs in a tool. A resource must stay read-only. |
| 4 | A standard way to open an incident, from a menu | Prompt | The user | A reusable workflow that a person starts on purpose, with arguments. The server writes the wording. The user only picks when. |
| 5 | A standard handover-note request | Prompt | The user | Same reasoning as 4. It is simple enough to return one string. |
| 6 | A nightly agent decides mid-task whether to fetch a runbook | Tool (read-only) | The model | No user is present to pick anything, and the model must decide when to fetch. That decision belongs to the model, so it is a tool. |

**The second block for need 2 and need 6.** The same runbook text can be offered as a resource *and* through a read-only tool. Then it works whether the host or the model does the fetching. The cost is two things to maintain and keep consistent. A strong answer for need 6 also says why a resource alone is risky there: resources are application-driven, and if the host does not attach one, the model never sees it.

**A common wrong answer for need 3:** "a resource, because it is about incident data". The test is not what the data is about. The test is whether something changes.

**A common wrong answer for need 4:** "a tool called start_incident". That hands the decision to the model. The team asked for something a person picks from a menu.

### A.2 Reference `handbook_data.py`

```python
"""On-call handbook data and rules. Plain Python: nothing from mcp is imported here."""

SERVICES = {  # synthetic data
    "payments": {"owner": "team-pay", "status": "degraded"},
    "search": {"owner": "team-find", "status": "healthy"},
    "login": {"owner": "team-id", "status": "healthy"},
}

RUNBOOKS = {  # key: (service, slug)
    ("payments", "restart-workers"): (
        "Runbook: restart the payment workers\n"
        "1. Check the queue depth.\n"
        "2. Restart one worker and wait two minutes.\n"
        "3. If the queue shrinks, restart the rest."
    ),
    ("payments", "failover"): (
        "Runbook: fail over payments to the standby\n"
        "1. Confirm the standby is healthy.\n"
        "2. Switch traffic.\n"
        "3. Tell the payments owner."
    ),
    ("search", "reindex"): (
        "Runbook: rebuild the search index\n"
        "1. Pause indexing jobs.\n"
        "2. Start a full reindex.\n"
        "3. Resume jobs when it finishes."
    ),
}

ACKS = []  # acknowledge() appends {"service": ..., "who": ...} here


class HandbookLookupError(Exception):
    """Raised when a service or runbook is not in the handbook."""


def service_record(service: str) -> dict:
    """Return one service's record, or raise if the service is unknown."""
    if not isinstance(service, str) or service not in SERVICES:
        known = ", ".join(sorted(SERVICES))
        raise HandbookLookupError(
            f"No service named {service!r} in the handbook. Known services: {known}."
        )
    return SERVICES[service]


def services_overview() -> dict:
    degraded = sum(1 for s in SERVICES.values() if s["status"] == "degraded")
    return {"total": len(SERVICES), "degraded": degraded, "services": sorted(SERVICES)}


def runbook_slugs(service: str) -> list[str]:
    service_record(service)  # raises for an unknown service
    return sorted(slug for (owner, slug) in RUNBOOKS if owner == service)


def runbook_text(service: str, slug: str) -> str:
    service_record(service)
    text = RUNBOOKS.get((service, slug))
    if text is None:
        available = ", ".join(runbook_slugs(service)) or "none"
        raise HandbookLookupError(
            f"No runbook {slug!r} for service {service!r}. "
            f"Runbooks for this service: {available}."
        )
    return text


def parse_severity(value: str) -> int:
    text = value.strip() if isinstance(value, str) else ""
    if text not in ("1", "2", "3", "4"):
        raise ValueError(
            f"severity must be 1, 2, 3 or 4 (1 is the most serious). Got {value!r}."
        )
    return int(text)


def acknowledge(service: str, who: str) -> dict:
    service_record(service)
    if not isinstance(who, str) or not who.strip():
        raise ValueError(
            "who must be the name of the person acknowledging, for example 'asha'. "
            "It was empty."
        )
    ACKS.append({"service": service, "who": who})
    return {"service": service, "acknowledged_by": who}
```

`service_record` is a sixth function that the exercise did not ask for. It is here because three other functions and both prompts need the same "is this service known?" check.

### A.3 Reference `server.py`

```python
"""On-call handbook MCP server. Learning prototype, not production."""
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ResourceNotFoundError, ToolError
from mcp.server.mcpserver.prompts.base import AssistantMessage, Message, UserMessage

import handbook_data as data

mcp = MCPServer("Handbook")


@mcp.resource("handbook://services", mime_type="application/json")
def services() -> dict:
    """Every service in the handbook, with a count of the degraded ones."""
    return data.services_overview()


@mcp.resource("handbook://{service}/runbooks/{slug}")
def runbook(service: str, slug: str) -> str:
    """The text of one runbook, chosen by service and runbook name."""
    try:
        return data.runbook_text(service, slug)
    except data.HandbookLookupError as exc:
        raise ResourceNotFoundError(str(exc))


@mcp.prompt(title="Start an incident")
def start_incident(service: str, severity: str = "3") -> list[Message]:
    """Open an incident conversation for one service.

    service is a service name from handbook://services, for example payments.
    severity is a whole number from 1 (most serious) to 4, sent as text, for example 2.
    """
    level = data.parse_severity(severity)       # raises ValueError on a bad value
    record = data.service_record(service)       # raises for an unknown service
    slugs = data.runbook_slugs(service)
    if slugs:
        uris = ", ".join(f"handbook://{service}/runbooks/{slug}" for slug in slugs)
        runbook_line = f"Runbooks for this service: {uris}."
    else:
        runbook_line = "This service has no runbooks in the handbook."
    return [
        UserMessage(
            f"We have an incident on {service}. Its current status is "
            f"{record['status']}. Severity: {level}."
        ),
        UserMessage(
            f"{runbook_line} Ask me for the symptoms, then suggest the first step."
        ),
        AssistantMessage("Understood. To start, here is what I need to know:"),
    ]


@mcp.prompt()
def handover_note(service: str) -> str:
    """Ask for an end-of-shift handover note. service is a name such as search."""
    record = data.service_record(service)
    return (
        f"Write a short handover note for the {service} service. "
        f"Owner: {record['owner']}. Current status: {record['status']}. "
        "List what happened this shift, what is still open, and what to watch."
    )


@mcp.tool()
def acknowledge_incident(service: str, who: str) -> str:
    """Record that a person has acknowledged an incident on a service.

    Use this only when the user states who has acknowledged the incident.
    Do not use it to look anything up: it changes data. service is a name from
    the handbook, for example payments. who is the person's name.
    """
    try:
        result = data.acknowledge(service, who)
    except (data.HandbookLookupError, ValueError) as exc:
        raise ToolError(str(exc))
    return f"{result['acknowledged_by']} acknowledged the incident on {result['service']}."


if __name__ == "__main__":
    mcp.run(transport="stdio")
```

### A.4 The reasoning for each decision

**Two files, with no MCP in the data file.** The rules live in plain functions, so `check_data.py` can test them with no server, no Inspector and no client code. The docs checked for this topic do not record a Python client call for reading a resource in a test, so this split is also the only way we could give you an automatic check. 5.3 used the same split for `ticket_api.py`.

**Thin decorated functions.** Each one calls a data function and translates the error into the right MCP error. If a decorated function holds real logic, that logic can only be checked by hand in the Inspector.

**`mime_type="application/json"` on `handbook://services`.** The function returns a dictionary, and the SDK turns it into JSON text. The SDK does not infer the MIME type. Without the argument the label would be `text/plain` (check 3c).

**No `mime_type` on the runbook template.** It returns a `str`, which is sent as text, and the default `text/plain` is correct.

**Two placeholders, two parameters, same names.** `{service}` and `{slug}` match `service` and `slug`. A mismatch stops the server at import (check 2). Each `{name}` matches one segment and stops at a `/`, which is what we want here.

**`ResourceNotFoundError` for a missing runbook.** The spec says a missing resource MUST return `-32602` and MUST NOT return an empty `contents` array. Letting `HandbookLookupError` escape would be an unexpected exception, and the caller would get a generic `-32603`, which says "the server broke" when the truth is "that URI does not exist". Returning `""` would be worse: a success that says nothing.

**Lookup by dictionary key.** `RUNBOOKS.get((service, slug))` can only return a runbook that exists. No file path is ever built from outside text, so a value such as `..` has nothing to climb out of. The SDK's default rejection of `..`, absolute paths and null bytes is a second barrier in front of this one (checks 3g and 3h). The spec says servers MUST validate all resource URIs. Here, "is it a key in the dictionary" is that validation.

**`severity: str`, converted inside the function.** Every prompt argument value is sent as a string. `parse_severity` accepts exactly four strings and returns an `int`. It compares text, so it cannot be fooled by `"2.5"`, `"-1"` or `""`. The docstring states the format, because the description is the only place a prompt can say it.

**A default of `"3"`, as a string.** A parameter with a default becomes an optional argument. The default has the same type as a real value would have, so one code path handles both.

**Validation before any message is built.** `parse_severity` and `service_record` run first. If either raises, the request fails and no messages are returned. A prompt for a service that does not exist would send the model off to work on nothing. The spec says servers SHOULD validate prompt arguments. What the client sees when a prompt function raises is not covered by the SDK Prompts page, so record what you observe; the expectation is an error and no messages.

**The prompt names the runbook URIs in text.** A prompt and a resource meet here: the prompt tells the reader where the runbooks are. A prompt message can also carry a `resource_link` or an embedded `resource` (lesson section 5, Part 4; lab step 17b). This answer does not use them: naming the URIs keeps the prompt small, and the model or host can fetch a runbook only when needed. The cost of embedding is that the full text travels with every prompt use.

**A final `AssistantMessage`.** It is pre-filled text in the assistant's voice and steers the next reply towards asking for facts first.

**`title="Start an incident"`.** The name `start_incident` is for programs. The title is what a person sees in a menu.

**`handover_note` returns a `str`.** One user message is enough, and a plain string becomes exactly that.

**`acknowledge_incident` is a tool.** It appends to `ACKS`. That is a side effect. The check for this decision is row 3s: after any number of reads, nothing has changed, and only the tool call added a record.

**`ToolError` for the tool's failures.** From 5.3: a wrong service name is something the model could fix, so it gets an error result it can read. Compare the three error routes in this one file: a missing resource is a protocol error `-32602`, a bad prompt argument fails the request, and a bad tool input is a readable error result. Only the tool has a model in the loop.

**Error messages name the valid values.** `Known services: login, payments, search.` tells the caller what to try next. The messages hold no stack trace and no file path.

**What this prototype does not do (Part B; Part C below adds completions and a change notice).** No access control, although the spec says access controls SHOULD be implemented for sensitive resources. No `listChanged` or `subscribe`, so a client is not told when data changes. No `completion/complete`, so a user must already know a valid service name. No automated test of the MCP layer (topic 5.7).

---

## Part B — Debug task: the returns-desk server

### B.1 The faults (three original, one added 2026-11)

| # | Symptom | Cause | Lesson mistake |
|---|---|---|---|
| 1 | Reading `returns://R-999/detail` succeeds with empty text | `if record is None: return ""` returns empty content for a resource that does not exist | Mistake 3: returning nothing, or a generic error, for a missing resource |
| 2 | The waiting count drops when someone only browses | `record["status"] = "reviewed"` inside the resource function. Reading performs an action | Mistake 4: putting an action in a resource |
| 3 | The draft says 77 days, or 1010 | `days_waiting * 2` on a string repeats the text. `"7" * 2` is `"77"` | Mistake 7: treating prompt arguments as typed |
| 4 (added 2026-11, deepening) | Typing `R-502` in the return-ID dropdown still offers all three IDs | `suggest_return_ids` never uses `prefix`. The SDK does not filter completions; the handler must | Mistake 11: completion handler that does not filter |

### B.2 Fixed `returns_server.py`

```python
"""Returns-desk MCP server. Learning prototype."""
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ResourceNotFoundError, ToolError
from mcp.server.mcpserver.prompts.base import AssistantMessage, Message, UserMessage
from mcp.types import (
    Completion,
    CompletionArgument,
    CompletionContext,
    PromptReference,
    ResourceTemplateReference,
)

mcp = MCPServer("Returns desk")

RETURNS = {  # synthetic data
    "R-501": {"item": "Kettle", "reason": "Arrived cracked", "status": "waiting"},
    "R-502": {"item": "Desk lamp", "reason": "Wrong colour", "status": "waiting"},
    "R-503": {"item": "Phone case", "reason": "Changed my mind", "status": "refunded"},
}


@mcp.resource("stats://returns", mime_type="application/json")
def returns_stats() -> dict[str, int]:
    """Live counts for the returns desk."""
    waiting = sum(1 for r in RETURNS.values() if r["status"] == "waiting")
    return {"waiting": waiting, "total": len(RETURNS)}


@mcp.resource("returns://{return_id}/detail")
def get_return_detail(return_id: str) -> str:
    """One return's item, reason and status."""
    record = RETURNS.get(return_id)
    if record is None:
        raise ResourceNotFoundError(f"No return with ID {return_id}")   # fix 1
    return (                                                            # fix 2: no write here
        f"Return {return_id}: {record['item']} ({record['reason']}). "
        f"Status: {record['status']}"
    )


@mcp.tool()
def mark_return_reviewed(return_id: str) -> str:                        # fix 2: the action
    """Mark one waiting return as reviewed.

    Use this only when the user says they have reviewed the return.
    Do not use it to look at a return: read returns://{return_id}/detail for that.
    return_id looks like R-501. Only a return with status waiting can be marked.
    """
    record = RETURNS.get(return_id)
    if record is None:
        raise ToolError(f"No return with ID {return_id!r}. IDs look like R-501.")
    if record["status"] != "waiting":
        raise ToolError(
            f"Return {return_id} has status {record['status']!r}. "
            "Only a waiting return can be marked as reviewed."
        )
    record["status"] = "reviewed"
    return f"Return {return_id} is now marked as reviewed."


@mcp.prompt()
def chase_return(return_id: str, days_waiting: str = "7") -> list[Message]:
    """Draft a reply to a customer whose return is late.

    return_id looks like R-501. days_waiting is a whole number of days, for example 7.
    """
    if not days_waiting.isdigit() or int(days_waiting) < 1:             # fix 3
        raise ValueError("days_waiting must be a whole number of days, 1 or more, for example 7.")
    escalate_after = int(days_waiting) * 2                              # fix 3
    return [
        UserMessage(f"The customer has waited {days_waiting} days for return {return_id}."),
        UserMessage(
            "Draft a short apology and promise an update. "
            f"Say that we escalate after {escalate_after} days in total."
        ),
        AssistantMessage("Here is a draft reply:"),
    ]


def suggest_return_ids(prefix: str) -> list[str]:
    """Return IDs that start with what the user has typed so far."""
    return [rid for rid in sorted(RETURNS) if rid.startswith(prefix)][:100]   # fix 4


@mcp.completion()
async def handle_completion(
    ref: PromptReference | ResourceTemplateReference,
    argument: CompletionArgument,
    context: CompletionContext | None,
) -> Completion | None:
    if isinstance(ref, ResourceTemplateReference) and argument.name == "return_id":
        return Completion(values=suggest_return_ids(argument.value))
    return None


if __name__ == "__main__":
    mcp.run(transport="stdio")
```

### B.3 The reasoning for each fix

**Fix 1 — raise, do not return empty.** The colleague treated `""` as a safe default. It is the opposite. The client gets a success and cannot tell "this return has no text" from "this return does not exist". The spec says a missing resource MUST return `-32602` and MUST NOT return an empty `contents` array. `ResourceNotFoundError` is the SDK's exception for that code. Changing the line to `RETURNS[return_id]` would be a different wrong answer: the `KeyError` is an unexpected exception and gives a generic `-32603`.

**Fix 2 — move the action to a tool.** A resource is passive, read-only data, and the application decides when it is read. A host may read it to show a preview, read it twice, or cache it. So "someone read it" does not mean "someone reviewed it". The honest need behind the bad line is real: the desk must be able to mark a return as reviewed. That is an action with a side effect, so it is a tool, and now the model (with the user's approval, as in 5.3) decides when it runs. The tool checks its own preconditions: the return exists and is still waiting. Deleting the line without adding the tool would pass scenario 2 but remove a feature the desk needs.

The answer to task question 5: a return is marked as reviewed only when the `mark_return_reviewed` tool is called, and the model decides when to call it, with a human able to deny the call.

**Fix 3 — convert and check the string.** Every prompt argument arrives as a string. `"7" * 2` is valid Python, so nothing crashed. This is the dangerous kind of fault: the output looked like a sentence and was wrong. The fix checks that the text is a whole number of 1 or more, then converts it with `int()` before doing arithmetic. A bad value such as `soon` now raises before any message is built, so the expectation is an error and no messages (record what you observe; the exact code is not covered by the SDK Prompts page). The docstring already stated the format, which was correct. The code simply did not act on it.

One limit of this fix: `str.isdigit()` is a simple check that is good enough for a learning prototype. The `int()` call sits after it and would raise `ValueError` for anything odd that slipped through, which also fails the request.

**Fix 4 (added 2026-11, deepening) — filter in the handler.** The Python SDK does not filter by `argument.value`. The colleague's helper accepted `prefix` and ignored it, so every request got every ID. Now `suggest_return_ids("R-502")` gives `['R-502']`, `suggest_return_ids("R-5")` gives all three, and `suggest_return_ids("zzz")` gives `[]`. An empty list for no match is correct: the SDK never turns it into an error. The cap of 100 is the spec's limit per response. Offline proof:

```bash
uv run python -c "import returns_server as r; print(r.suggest_return_ids('R-502')); print(r.suggest_return_ids('zzz'))"
```

Expected after the fix: `['R-502']` and `[]`. With the planted fault the first line was `['R-501', 'R-502', 'R-503']`. A deeper point for a real system: filtering by prefix is the minimum. The spec says servers MUST control access to sensitive suggestions, so a real handler also filters by what the caller may see. A dropdown that lists IDs a caller cannot read is an information leak, even if the read itself is refused.

### B.4 What the debug task did not plant

The MIME type on `stats://returns` is correct, the placeholder name matches the parameter, and the prompt's required and optional arguments are right. If you "fixed" one of those, check what you changed and why.

`return_id` is not checked against `RETURNS` in the prompt. That is a gap, not one of the four planted faults. Adding the check is a reasonable improvement, for the same reason the exercise validates `service`.

---

## Part C — Exercise extension: completions, paging, notices, blob (added 2026-11, deepening)

Reference answers, not the only correct ones. Pass marks: `check_part_c.py` shows 27 `PASS` lines, and Part B's `check_data.py` still shows 23.

### C.1 Add to `handbook_data.py`

Add `import base64` under the module docstring, then:

```python
LOGO_BYTES = base64.b64decode("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7")

VALID_STATUSES = ("healthy", "degraded", "down")
MAX_SUGGESTIONS = 100  # the spec's cap on values per completion response


class InvalidCursorError(Exception):
    """Stands in for JSON-RPC error -32602 on a bad cursor."""


def suggest_services(prefix: str, allowed: set[str]) -> list[str]:
    names = sorted(n for n in SERVICES if n in allowed and n.startswith(prefix))
    return names[:MAX_SUGGESTIONS]


def suggest_slugs(service: str, prefix: str, allowed: set[str]) -> list[str]:
    if service not in SERVICES or service not in allowed:
        return []
    return [s for s in runbook_slugs(service) if s.startswith(prefix)][:MAX_SUGGESTIONS]


def _make_cursor(offset: int) -> str:
    return base64.urlsafe_b64encode(f"offset:{offset}".encode()).decode()


def _read_cursor(cursor: str, total: int) -> int:
    try:
        label, number = base64.urlsafe_b64decode(cursor.encode()).decode().split(":")
        offset = int(number)
    except Exception:
        offset, label = -1, ""
    if label != "offset" or not 0 <= offset < total:
        raise InvalidCursorError(
            "That cursor is not valid. Start again without a cursor, "
            "or use the nextCursor from the previous page."
        )
    return offset


def list_runbook_uris(cursor: str | None = None, page_size: int = 2) -> dict:
    if page_size < 1:
        raise ValueError(f"page_size must be 1 or more, for example 2. Got {page_size!r}.")
    uris = sorted(f"handbook://{svc}/runbooks/{slug}" for (svc, slug) in RUNBOOKS)
    start = 0 if cursor is None else _read_cursor(cursor, len(uris))
    result = {"uris": uris[start:start + page_size], "ttlMs": 300000, "cacheScope": "public"}
    if start + page_size < len(uris):
        result["nextCursor"] = _make_cursor(start + page_size)
    return result


class Subscription:
    def __init__(self, uris):
        self.uris = set(uris)
        self.events = []


class ChangeBus:
    """Stand-in for the SDK's in-process bus: exact match, no replay."""

    def __init__(self):
        self._subs = []

    def listen(self, uris) -> Subscription:
        sub = Subscription(uris)
        self._subs.append(sub)
        return sub

    def close(self, sub: Subscription) -> None:
        if sub in self._subs:
            self._subs.remove(sub)

    def publish_updated(self, uri: str) -> None:
        for sub in self._subs:
            if uri in sub.uris:
                sub.events.append(
                    {"method": "notifications/resources/updated", "params": {"uri": uri}}
                )


def set_status(service: str, status: str) -> dict:
    record = service_record(service)
    if status not in VALID_STATUSES:
        raise ValueError(
            f"status must be one of {', '.join(VALID_STATUSES)}. Got {status!r}."
        )
    record["status"] = status
    return {"service": service, "status": status}
```

### C.2 Add to `server.py`

Add these imports with the others. (`server.py` needs no `base64` import, because `LOGO_BYTES` is decoded in the data file.)

```python
from mcp.server.mcpserver import Context
from mcp.types import (
    Completion,
    CompletionArgument,
    CompletionContext,
    PromptReference,
    ResourceTemplateReference,
)

CALLER_ALLOWED = {"payments", "search"}  # synthetic caller: may not see "login"


@mcp.resource("handbook://logo", mime_type="image/gif")
def logo() -> bytes:
    """A 1x1 placeholder logo for the handbook."""
    return data.LOGO_BYTES


@mcp.tool()
async def set_service_status(service: str, status: str, ctx: Context) -> str:
    """Set a service's status to healthy, degraded or down.

    Use this only when the user states the new status. This changes data and
    tells subscribers that handbook://services changed. Do not use it to look
    anything up. service is a name from the handbook, for example payments.
    """
    try:
        result = data.set_status(service, status)
    except (data.HandbookLookupError, ValueError) as exc:
        raise ToolError(str(exc))
    await ctx.notify_resource_updated("handbook://services")
    return f"{result['service']} is now {result['status']}."


@mcp.completion()
async def handle_completion(
    ref: PromptReference | ResourceTemplateReference,
    argument: CompletionArgument,
    context: CompletionContext | None,
) -> Completion | None:
    if isinstance(ref, ResourceTemplateReference):
        if argument.name == "service":
            return Completion(values=data.suggest_services(argument.value, CALLER_ALLOWED))
        if argument.name == "slug":
            chosen = (context.arguments or {}).get("service", "") if context else ""
            return Completion(values=data.suggest_slugs(chosen, argument.value, CALLER_ALLOWED))
    if isinstance(ref, PromptReference) and argument.name == "service":
        return Completion(values=data.suggest_services(argument.value, CALLER_ALLOWED))
    return None
```

Put the new decorated functions above the run block.

### C.3 Reasoning

**Logic in the data file again.** Completion filtering, the paging rules and the bus rules are plain functions, so `check_part_c.py` tests them offline. The handler only chooses which function to call. A handler with the filter inside it could be tested only by hand.

**Blob.** `LOGO_BYTES` is `bytes`, so the SDK sends a base64 `blob`. The MIME type is set by hand (`image/gif`) because it is never inferred. Forget it and the label is `text/plain` (mistake 18).

**Completion filters twice.** First by `allowed` (the caller), then by prefix. The spec says servers MUST control access to sensitive suggestions and prevent disclosure through completions. `suggest_slugs` returns `[]` for a service the caller may not see, instead of an error, so it does not even confirm that the service exists. Returning `[]` for no match matches what the SDK does anyway: no error.

**The cap.** `MAX_SUGGESTIONS = 100` is the spec's limit. The Python page states no limit, so the code applies the spec's.

**Paging.** The server picks the page size and the cursor format. The client treats the cursor as opaque. A missing `nextCursor` is the end. A bad cursor raises one error with one message that gives the recovery step, standing in for `-32602`. `ttlMs` is 300000 and `cacheScope` is `"public"` because the list is the same for every caller, matching the spec's own example. These two fields live in the stand-in only: the Python SDK pages checked do not show how to set them, and pagination there needs the low-level `Server`.

**Bus.** Exact match, no replay, and no error when nobody listens: the three documented behaviours of the SDK's in-process bus. The real server gets the same effect from `ctx.notify_resource_updated`. The stand-in is for learning and testing the rules. It is not what the server runs.

**`set_service_status` is a tool.** It changes data, so it is not a resource and not a prompt. It raises `ToolError` for failures the model could fix, as in Part B. After the change it publishes `handbook://services`. The notice carries only the URI; a subscriber must call `resources/read` to get the new counts.

**Written answers (`DECISIONS_C.md`)**

1. `resources/list`: `ttlMs` 300000, `cacheScope` `public`, because every caller sees the same list (the spec's own example values; the list MAY vary with the caller's authorization, and if yours does, a shared proxy must not serve one caller's list to another, so use `private` then). `handbook://me/oncall-shifts`: a short `ttlMs` such as 60000 and `private`, because the result depends on the signed-in user. A wrong `public` could leak across users.
2. It missed the update. A stream is not a replay log and events published while disconnected are dropped. On reconnect it must send `subscriptions/listen` again (on stdio the server holds no subscription state) and then re-read `handbook://services`, whether or not it saw a notice.
3. With the default in-process bus, a publish on replica A does not reach a stream held on replica B, and nothing errors, so it works in a one-process test and fails quietly in production. Implement a shared `SubscriptionBus` (`publish`, `subscribe`) and pass it with `MCPServer("Handbook", subscriptions=bus)`. Also keep the re-read-on-reconnect habit as a safety net.
4. First, a completion list is a hint to the user, not access control. The read of `handbook://login/runbooks/x` and the prompt for `login` still work, because nothing checks the caller there. The spec says servers SHOULD check permissions on the operation itself. Second, hiding a name from a dropdown does not stop a person from typing it, and other responses (errors, listings, prompt text) may name it. The same applies to `cacheScope`: a caching hint is not an access check either.
5. Attach: `@handbook:handbook://payments/runbooks/restart-workers` (the form is `@server:protocol://resource/path`). Start: `/mcp__handbook__start_incident payments 2` (arguments are space-separated and split on whitespace, so one token each). Verified from the Claude Code MCP page only, and not run by the content team. Not verified: whether Claude Code uses completions for these arguments, and how it treats binary resources such as `handbook://logo`.

**What this still does not do.** No real access control on the reads, no per-event recheck of subscriptions, no rate limit on completions (the spec says servers MUST rate limit them), and no `ttlMs` on the real server because the SDK way to set it was not found.
